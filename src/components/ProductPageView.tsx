import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { LiquidHeart } from './motion/LiquidHeart';
import { ArrowLeft, ArrowRight, Check, Minus, Plus, ShoppingBag } from 'lucide-react';
import type { CanvasFrame, CanvasSize, FrameColour, PrintSizeKey, Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { finishOf } from '../gallery/finish';
import '../gallery/frames.css';
import { FinishPhotos } from './FinishPhotos';
import { Mrp } from './Mrp';
import { offerFor, useSite } from '../data/siteClient';
import { canvasSizes, colourNames, dimensions, frameNames, optionKey, startingVariant } from '../catalog/canvasOptions';
import { displayName, editorial } from '../catalog/editorial';
import { collectionsWith } from '../data/collections';
import { plainClick } from '../gallery/plainClick';
import type { CanvasOrigin } from '../gallery/origin';
import { ProductStage, type StageHandle } from '../gallery/ProductStage';
import { estimatedDelivery } from '../utils/delivery';
import { useScrollFromAbove } from '../utils/heldPage';
import { ArtGrid } from '../gallery/ArtGrid';
import { pairs } from '../gallery/arrange';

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

const centimetres = (cm: string) => { const [width, height] = cm.split(' × ').map(parseFloat); return width > 0 && height > 0 ? { width, height } : { width: 60, height: 60 }; };

export function ProductPageView({ product, products, wishlistIds, onToggleWishlist, onSelectProduct, onShop, onAddToCart, onBuyNow, onClose, stage = null, origin = null, arrive }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const buy = useRef<HTMLButtonElement>(null);
  const view = useRef<StageHandle>(null), packing = useRef(false);
  useImperativeHandle(stage, () => view.current!, []);
  const name = displayName(product), vastu = editorial(product)?.vastu;
  const sizes = product.canvasFamily ? canvasSizes(product.canvasFamily) : Object.values(product.variants).map(v => v.size);
  // Open on the option behind the "From" price, so the first price shown is one that can be bought.
  const [first] = useState(() => startingVariant(product).size.split('-'));
  const [dimension, setDimension] = useState<PrintSizeKey>(product.canvasFamily ? first[0] as PrintSizeKey : startingVariant(product).size);
  const [frame, setFrame] = useState<CanvasFrame>(first[1] && first[1] in frameNames ? first[1] as CanvasFrame : 'stretched');
  const [colour, setColour] = useState<FrameColour>(first[2] && first[2] in colourNames ? first[2] as FrameColour : 'black');
  const selected = sizes.includes(dimension as CanvasSize) ? dimension : sizes[0];
  const keyFor = (value: PrintSizeKey) => product.canvasFamily ? optionKey(value as CanvasSize, frame, colour) : value;
  const size = keyFor(selected);
  const smallOnly = (v: PrintSizeKey) => v === '8x12' || v === '16x20';
  // The rooms are composed around the largest size. They show it until a size is picked, then show that one to scale.
  const [picked, setPicked] = useState(false);
  // 8x12 / 16x20 are stretched-only: choosing a frame moves to 20x30, choosing a
  // small size returns to stretched. Never resolve a variant that does not exist.
  const chooseFrame = (value: CanvasFrame) => { setFrame(value); if (value !== 'stretched' && smallOnly(selected)) setDimension('20x30'); };
  const chooseSize = (value: PrintSizeKey) => { setDimension(value); if (smallOnly(value)) setFrame('stretched'); setPicked(true); };
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  useEffect(() => { if (!added) return; const timer = window.setTimeout(() => setAdded(false), 1400); return () => window.clearTimeout(timer); }, [added]);
  useEffect(() => { if (arrive) root.current?.focus({ preventScroll: true }); }, []);
  // Over a page, the product's wall starts exactly where the page's wall is, so the two read as one surface.
  useLayoutEffect(() => { if (onClose) root.current?.style.setProperty('--wall-y', `${Math.round(document.body.getBoundingClientRect().top)}px`); }, []);
  useScrollFromAbove(root, Boolean(onClose));
  // The bar at the foot of a phone screen appears once the main button has scrolled away.
  const [barOn, setBarOn] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setBarOn(!entry.isIntersecting && entry.boundingClientRect.bottom < innerHeight / 2));
    observer.observe(buy.current!);
    return () => observer.disconnect();
  }, []);
  const variant = product.variants[size] ?? product.variants[selected] ?? Object.values(product.variants)[0];
  const listed = dimensions(selected, product.canvasFamily), largest = dimensions(sizes[sizes.length - 1], product.canvasFamily);
  const shown = picked ? listed : largest;
  const site = useSite();
  const offer = offerFor(site.offers, product, size);
  const finish = product.canvasFamily ? finishOf(frame, colour) : 'stretched';
  const saved = wishlistIds.includes(product.id);
  const arrival = estimatedDelivery();
  const related = pairs(products.filter(p => p.id !== product.id && p.status === 'active').sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)), 4);
  const themes = collectionsWith(product);
  /** The canvas is packed first, and the bag opens as its box drops in. */
  const add = async () => {
    if (!variant.inStock || packing.current) return;
    packing.current = true;
    try { await view.current?.pack(); } catch { /* the canvas goes into the bag either way */ }
    packing.current = false;
    onAddToCart(product.id, size, quantity); setAdded(true);
  };

  return <div className="gp" ref={root} tabIndex={-1} data-over={onClose ? '' : undefined} data-lenis-prevent={onClose ? '' : undefined}
    role={onClose ? 'dialog' : undefined} aria-label={onClose ? name : undefined}>
    <div className="gp-wall" aria-hidden="true" />
    <div className="gp-main">
      <section className="gp-stage" aria-label={name + ' in your home'}>
        <ProductStage handle={view} imageUrl={product.imageUrl} title={name} family={product.canvasFamily ?? 'portrait'} category={product.category} nominal={centimetres(shown.cm)} reference={centimetres(largest.cm)} angleUrl={product.studioAngleUrl} closeupUrl={product.studioCloseupUrl} origin={origin} arrive={arrive} finish={finish} />
      </section>
      {onClose
        ? <button type="button" className="gp-back gp-reveal" onClick={onClose}><ArrowLeft size={17} aria-hidden="true" /> Back</button>
        : <nav aria-label="Breadcrumb" className="gp-back"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/shop" onClick={e => { if (plainClick(e)) { e.preventDefault(); onShop(); } }}>All canvases</a></nav>}

      <section className="gp-info" aria-labelledby="product-title">
        <i className="gp-pier gp-reveal" aria-hidden="true" />
        <header className="gp-reveal">
          <h1 id="product-title">{name}</h1>
          <p className="product-price" aria-live="polite">{formatInr(variant.priceInr)}<Mrp variant={variant} full /><span>Delivery included</span></p>
          {offer && variant.inStock && <p className="gp-offer"><b>{offer.code}</b> {offer.title}. Applied at checkout.</p>}
        </header>
        <div className="gp-reveal">
          <div className="gp-label"><h2 id="size-heading">Size</h2><span className="gp-shown" aria-live="polite">Shown at {shown.inches}</span></div>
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
              <FinishPhotos gallery={product.gallery} finish={finish} title={name} />
          </>}
          </>}
        </div>
        <div className="gp-buy gp-reveal">
          <p className="gp-arrival">Estimated delivery: <time dateTime={arrival.iso}>{arrival.label}</time></p>
          <div className="gp-order">
            <div className="quantity-control" role="group" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus size={16}/></button><span>{quantity}</span><button type="button" aria-label="Increase quantity" disabled={quantity === 20} onClick={() => setQuantity(q => Math.min(20, q + 1))}><Plus size={16}/></button></div>
            <button ref={buy} className="premium-button product-add" type="button" disabled={!variant.inStock} onClick={add}>{added ? <Check size={18}/> : <ShoppingBag size={18}/>}<span>{!variant.inStock ? 'Currently unavailable' : added ? 'Added to cart' : 'Add to cart · ' + formatInr(variant.priceInr * quantity)}</span></button>
            <button className="wishlist-toggle" type="button" onClick={() => onToggleWishlist(product.id)} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}><LiquidHeart size={19} saved={saved} /></button>
          </div>
          <button className="premium-button product-add product-buy-now" type="button" disabled={!variant.inStock} onClick={() => onBuyNow(product.id, size, quantity)}><span>Buy now</span><ArrowRight size={18}/></button>
        </div>
        <div className="gp-details gp-reveal">
          <details><summary>The artwork</summary><p className="product-description">{product.description}</p></details>
          <details><summary>Canvas and sizes</summary>
            <ul>{product.paperSpec.split(' · ').map(fact => <li key={fact}>{fact}</li>)}</ul>
            <table><thead><tr><th scope="col">Size</th><th scope="col">Centimetres</th></tr></thead><tbody>{sizes.map(key => { const d = dimensions(key, product.canvasFamily); return <tr key={key}><td>{d.inches}</td><td>{d.cm}</td></tr>; })}</tbody></table>
            <p>Above a sofa or console, art about two thirds as wide as the furniture usually looks settled. <a href="/journal/choosing-the-right-canvas-size">How to choose a size</a></p>
          </details>
          {vastu && <details><summary>Vastu and tradition</summary><p>{vastu}</p><p>This is traditional belief, shared for interest. It is not a promise of any outcome.</p></details>}
          <details><summary>Care</summary><p>Dust gently with a dry, soft cloth. Avoid moisture and prolonged direct sunlight.</p></details>
          <details><summary>Shipping and returns</summary><p>We aim to dispatch within 2 business days of order confirmation. Delivery is included across serviceable locations in India, and the date above is an estimate. <a href="/shipping-policy">Shipping policy</a></p><p>If your canvas arrives damaged or defective, contact us within 7 days of delivery. Eligible damage or defects qualify for a replacement or refund. <a href="/refund-policy">Refund policy</a></p></details>
        </div>
        <p className="gp-note gp-reveal">Secure checkout through Razorpay. Rooms are illustrative and to approximate scale.</p>
      </section>
    </div>
    <div className="gp-more gp-reveal">
      <section className="related-products" aria-labelledby="related-heading"><h2 id="related-heading">You may also like</h2><ArtGrid products={related} wishlistIds={wishlistIds} onToggleWishlist={onToggleWishlist} onOpenProduct={onSelectProduct} /></section>
      {themes.length > 0 && <nav className="theme-links" aria-label="Collections with this artwork">{themes.map(theme => <a key={theme.slug} href={'/collections/' + theme.slug}>{theme.name}</a>)}</nav>}
    </div>
    <div className="product-sticky-bar" data-on={barOn || undefined} inert={!barOn}>
      <div className="product-sticky-price"><span>{formatInr(variant.priceInr * quantity)}<Mrp variant={variant} quantity={quantity} /></span><small>{listed.inches}</small></div>
      <button type="button" disabled={!variant.inStock} onClick={add}>{variant.inStock ? 'Add to cart' : 'Unavailable'}</button>
    </div>
  </div>;
}
