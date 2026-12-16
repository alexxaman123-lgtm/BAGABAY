import { useEffect, useRef, useState, type Ref } from 'react';
import { ArrowLeft, ArrowRight, Check, Heart, Minus, PackageCheck, Plus, ShoppingBag, Truck } from 'lucide-react';
import type { CanvasFrame, CanvasSize, FrameColour, PrintSizeKey, Product } from '../types/commerce';
import { formatInr, getActiveDiscountTier } from '../utils/commerceRules';
import { canvasSizes, colourNames, dimensions, frameNames, optionKey, startingVariant } from '../catalog/canvasOptions';
import { plainClick } from '../gallery/GalleryWall';
import type { CanvasOrigin } from '../gallery/origin';
import { ProductStage, type StageHandle } from '../gallery/ProductStage';
import { CanvasProductCard } from './CanvasProductCard';

interface Props {
  product: Product; products: Product[]; wishlistIds: string[];
  onToggleWishlist: (id: string) => void; onSelectProduct: (product: Product) => void; onShop: () => void;
  onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void; onBuyNow: (id: string, size: PrintSizeKey, quantity: number) => void;
  /** Set when the product opened over another page, which is still there behind the wall. */
  onClose?: () => void;
  stage?: Ref<StageHandle>;
  origin?: CanvasOrigin | null;
  arrive?: 'open' | 'swap';
}

export function ProductPageView({ product, products, wishlistIds, onToggleWishlist, onSelectProduct, onShop, onAddToCart, onBuyNow, onClose, stage = null, origin = null, arrive }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const sizes = product.canvasFamily ? canvasSizes(product.canvasFamily) : Object.values(product.variants).map(v => v.size);
  // Open on the option behind the "From" price, so the first price shown is one that can be bought.
  const [first] = useState(() => startingVariant(product).size.split('-'));
  const [dimension, setDimension] = useState<PrintSizeKey>(product.canvasFamily ? first[0] as PrintSizeKey : startingVariant(product).size);
  const [frame, setFrame] = useState<CanvasFrame>(first[1] && first[1] in frameNames ? first[1] as CanvasFrame : 'stretched');
  const [colour, setColour] = useState<FrameColour>(first[2] === 'gold' ? 'gold' : 'black');
  const selected = sizes.includes(dimension as CanvasSize) ? dimension : sizes[0];
  const keyFor = (value: PrintSizeKey) => product.canvasFamily ? optionKey(value as CanvasSize, frame, colour) : value;
  const size = keyFor(selected);
  const smallOnly = (v: PrintSizeKey) => v === '8x12' || v === '16x20';
  const [view, setView] = useState<'close' | 'room'>('close');
  // 8x12 / 16x20 are stretched-only: choosing a frame moves to 20x30, choosing a
  // small size returns to stretched. Never resolve a variant that does not exist.
  const chooseFrame = (value: CanvasFrame) => { setFrame(value); if (value !== 'stretched' && smallOnly(selected)) setDimension('20x30'); };
  // Sizes only mean something next to furniture, so choosing one steps back into the room.
  const chooseSize = (value: PrintSizeKey) => { setDimension(value); if (smallOnly(value)) setFrame('stretched'); setView('room'); };
  const [quantity, setQuantity] = useState(1);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [added, setAdded] = useState(false);
  useEffect(() => { if (!added) return; const timer = window.setTimeout(() => setAdded(false), 1400); return () => window.clearTimeout(timer); }, [added]);
  useEffect(() => { if (arrive) root.current?.focus({ preventScroll: true }); }, []);
  const variant = product.variants[size] ?? product.variants[selected] ?? Object.values(product.variants)[0];
  const listed = dimensions(selected, product.canvasFamily), [cmWidth, cmHeight] = listed.cm.split(' × ').map(parseFloat);
  const nominal = cmWidth > 0 && cmHeight > 0 ? { width: cmWidth, height: cmHeight } : { width: 60, height: 60 };
  const offer = getActiveDiscountTier(variant.priceInr);
  const saved = wishlistIds.includes(product.id);
  const photographs = [
    { src: product.roomMockupUrl, label: 'Living room' },
    { src: product.roomMockup2Url, label: 'Lounge' },
    { src: product.studioAngleUrl, label: 'Canvas profile' },
    { src: product.studioCloseupUrl, label: 'Corner detail' },
  ].filter((image): image is { src: string; label: string } => Boolean(image.src) && !failedImages.includes(image.src!) && !/^(slot|svg):/.test(image.src!));
  const related = products.filter(p => p.id !== product.id && p.status === 'active').sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0, 4);

  return <div className="gp" ref={root} tabIndex={-1} data-over={onClose ? '' : undefined} data-lenis-prevent={onClose ? '' : undefined}
    role={onClose ? 'dialog' : undefined} aria-label={onClose ? product.title : undefined}>
    <div className="gp-wall" aria-hidden="true" />
    <div className="gp-main">
      <section className="gp-stage" aria-label={product.title + ' on the wall'}>
        <ProductStage handle={stage} imageUrl={product.imageUrl} title={product.title} family={product.canvasFamily ?? 'portrait'} nominal={nominal} view={view} origin={origin} arrive={arrive} />
        <div className="gp-tools gp-reveal">
          <div className="gp-views" role="group" aria-label="Viewing distance">
            <button type="button" aria-pressed={view === 'close'} onClick={() => setView('close')}>Up close</button>
            <button type="button" aria-pressed={view === 'room'} onClick={() => setView('room')}>In a room</button>
          </div>
          <p>{view === 'close' ? 'Drag the canvas to turn it' : `${listed.inches}, to approximate scale`}</p>
        </div>
      </section>
      {onClose
        ? <button type="button" className="gp-back gp-reveal" onClick={onClose}><ArrowLeft size={17} aria-hidden="true" /> Back</button>
        : <nav aria-label="Breadcrumb" className="gp-back"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/shop" onClick={e => { if (plainClick(e)) { e.preventDefault(); onShop(); } }}>All canvases</a></nav>}

      <section className="gp-info" aria-labelledby="product-title">
        <i className="gp-pier gp-reveal" aria-hidden="true" />
        <header className="gp-reveal">
          <h1 id="product-title">{product.title}</h1>
          <p className="product-subtitle">{product.subtitle}</p>
          <p className="product-price" aria-live="polite">{formatInr(variant.priceInr)}<span>Delivery included</span></p>
          {offer && <p className="gp-offer">{formatInr(variant.priceInr - Math.round(variant.priceInr * offer.rate))} after the automatic {Math.round(offer.rate * 100)}% offer</p>}
        </header>
        <div className="gp-reveal">
          <h2 id="size-heading">Size</h2>
          <div className="product-sizes" role="group" aria-labelledby="size-heading">
            {sizes.map(key => { const option = product.variants[keyFor(key)] ?? product.variants[key]; return <button key={key} type="button" aria-pressed={key === selected} onClick={() => chooseSize(key)}>
              <strong>{dimensions(key, product.canvasFamily).inches}</strong><span>{option.inStock ? formatInr(option.priceInr) : 'Sold out'}</span>
            </button>; })}
          </div>
          {product.canvasFamily && <>
            <h2 id="finish-heading">Finish</h2>
            <div className="finish-options" role="group" aria-labelledby="finish-heading">
              {(Object.keys(frameNames) as CanvasFrame[]).map(value => <button key={value} type="button" aria-pressed={frame === value} onClick={() => chooseFrame(value)}>{frameNames[value]}</button>)}
            </div>
            {frame !== 'stretched' && <>
              <div className="finish-options gp-colours" role="group" aria-label="Frame colour">
                {(Object.keys(colourNames) as FrameColour[]).map(value => <button key={value} type="button" aria-pressed={colour === value} onClick={() => setColour(value)}><i className={'frame-swatch ' + value} aria-hidden="true"/>{colourNames[value]}</button>)}
              </div>
              <p className="gp-note">The wall view shows the canvas without its frame.</p>
            </>}
          </>}
        </div>
        <div className="gp-buy gp-reveal">
          <div className="product-quantity-row"><span>Quantity</span><div className="quantity-control"><button type="button" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus size={16}/></button><span>{quantity}</span><button type="button" aria-label="Increase quantity" disabled={quantity === 20} onClick={() => setQuantity(q => Math.min(20, q + 1))}><Plus size={16}/></button></div><button className="wishlist-toggle" type="button" onClick={() => onToggleWishlist(product.id)} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}><Heart size={19} fill={saved ? 'currentColor' : 'none'}/></button></div>
          <button className="premium-button product-add" type="button" disabled={!variant.inStock} onClick={() => { if (variant.inStock) { onAddToCart(product.id, size, quantity); setAdded(true); } }}>{added ? <Check size={18}/> : <ShoppingBag size={18}/>}<span>{!variant.inStock ? 'Currently unavailable' : added ? 'Added to cart' : 'Add to cart · ' + formatInr(variant.priceInr * quantity)}</span></button>
          <button className="premium-button product-add product-buy-now" type="button" disabled={!variant.inStock} onClick={() => onBuyNow(product.id, size, quantity)}><span>Buy now</span><ArrowRight size={18}/></button>
          <p className="gp-note">Secure checkout with UPI, cards and more through Razorpay.</p>
        </div>
        <div className="gp-reveal">
          <h2>About this artwork</h2>
          <p className="product-description">{product.description}</p>
          <h2>Material</h2>
          <dl className="gp-facts">
            {product.zodiacSign && <div><dt>Subject</dt><dd>{product.zodiacSign}</dd></div>}
            <div><dt>Size</dt><dd>{listed.inches} ({variant.dimensionsCm})</dd></div>
            {product.paperSpec.split(' · ').map((fact, i) => <div key={fact}><dt>{['Canvas', 'Sides', 'Hanging'][i] ?? 'Detail'}</dt><dd>{fact}</dd></div>)}
          </dl>
          <div className="product-reassurance"><span><Truck size={18}/> Delivery included across India</span><span><PackageCheck size={18}/> Arrives ready to hang</span></div>
          <details><summary>Shipping &amp; care</summary><p>We aim to dispatch within 2 business days of order confirmation. Dust gently with a dry, soft cloth. Avoid moisture and prolonged direct sunlight.</p><a href="/shipping-policy">Read our shipping policy <ArrowRight size={14}/></a></details>
          <details><summary>Damage &amp; replacement</summary><p>If your canvas arrives damaged or defective, contact us within 7 days of delivery. Eligible damage or defects qualify for a replacement or refund.</p><a href="/refund-policy">Read our refund policy <ArrowRight size={14}/></a></details>
        </div>
      </section>
    </div>
    <div className="gp-more gp-reveal">
      {photographs.length > 0 && <section aria-labelledby="photographs-heading">
        <h2 id="photographs-heading">More views</h2>
        <div className="gp-photographs">{photographs.map(item => <figure key={item.src}><img src={item.src} alt={product.title + ', ' + item.label.toLowerCase()} loading="lazy" decoding="async" onError={() => setFailedImages(prev => [...prev, item.src])}/><figcaption>{item.label}</figcaption></figure>)}</div>
        <p className="gp-note">Room previews are illustrative. Please check the selected dimensions for your space.</p>
      </section>}
      <section className="related-products" aria-labelledby="related-heading"><h2 id="related-heading">More art to <em>come home to.</em></h2><div className="catalog-grid">{related.map(p => <CanvasProductCard key={p.id} product={p} isWishlisted={wishlistIds.includes(p.id)} onToggleWishlist={onToggleWishlist} onOpenProduct={onSelectProduct} onAddToCart={onAddToCart}/>)}</div></section>
    </div>
    <div className="product-sticky-bar gp-reveal">
      <div className="product-sticky-price"><span>{formatInr(variant.priceInr * quantity)}</span><small>{listed.inches}</small></div>
      <button type="button" disabled={!variant.inStock} onClick={() => onAddToCart(product.id, size, quantity)}>{variant.inStock ? 'Add to cart' : 'Unavailable'}</button>
    </div>
  </div>;
}
