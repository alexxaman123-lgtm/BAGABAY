import { canvas3q } from '../utils/mockups';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Heart, Minus, Plus, ShoppingBag, Truck, PackageCheck } from 'lucide-react';
import type { CanvasFrame, CanvasSize, FrameColour, PrintSizeKey, Product } from '../types/commerce';
import { formatInr, getActiveDiscountTier } from '../utils/commerceRules';
import { canvasSizes, colourNames, dimensions, frameNames, optionKey } from '../catalog/canvasOptions';
import { CanvasProductCard } from './CanvasProductCard';

interface Props { product: Product; products: Product[]; wishlistIds: string[]; onToggleWishlist: (id: string) => void; onSelectProduct: (product: Product) => void; onShop: () => void; onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void; onBuyNow: (id: string, size: PrintSizeKey, quantity: number) => void; }
export function ProductPageView({ product, products, wishlistIds, onToggleWishlist, onSelectProduct, onShop, onAddToCart, onBuyNow }: Props) {
  const sizes = product.canvasFamily ? canvasSizes(product.canvasFamily) : Object.values(product.variants).map(v => v.size);
  const [dimension, setDimension] = useState<PrintSizeKey>(sizes[0]);
  const [frame, setFrame] = useState<CanvasFrame>('stretched');
  const [colour, setColour] = useState<FrameColour>('black');
  const selected = sizes.includes(dimension as CanvasSize) ? dimension : sizes[0];
  const keyFor = (value: PrintSizeKey) => product.canvasFamily ? optionKey(value as CanvasSize, frame, colour) : value;
  const size = keyFor(selected);
  const smallOnly = (v: PrintSizeKey) => v === '8x12' || v === '16x20';
  // 8x12 / 16x20 are stretched-only: choosing a frame moves to 20x30, choosing a
  // small size returns to stretched. Never resolve a variant that does not exist.
  const chooseFrame = (value: CanvasFrame) => { setFrame(value); if (value !== 'stretched' && smallOnly(selected)) setDimension('20x30'); };
  const chooseSize = (value: PrintSizeKey) => { setDimension(value); if (smallOnly(value)) setFrame('stretched'); };
  const [quantity, setQuantity] = useState(1);
  const [view, setView] = useState(0);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [added, setAdded] = useState(false);
  useEffect(() => { if (!added) return; const timer = window.setTimeout(() => setAdded(false), 1400); return () => window.clearTimeout(timer); }, [added]);
  const gallery = [
    { src: canvas3q(product.imageUrl), label: 'Canvas' },
    { src: product.roomMockupUrl, label: 'Living room' },
    { src: product.imageUrl, label: 'Artwork' },
    { src: product.studioAngleUrl, label: 'Canvas profile' },
    { src: product.studioCloseupUrl, label: 'Corner detail' },
    { src: product.roomMockup2Url, label: 'Lounge' },
  ].filter((image): image is { src: string; label: string } => Boolean(image.src) && !failedImages.includes(image.src!) && !/^(slot|svg):/.test(image.src!));
  const image = gallery[view] ?? gallery[0];
  const variant = product.variants[size] ?? product.variants[selected] ?? Object.values(product.variants)[0];
  const offer = getActiveDiscountTier(variant.priceInr);
  const related = products.filter(p => p.id !== product.id && p.status === 'active').sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0, 4);
  return <div className="product-page premium-content">
    <nav aria-label="Breadcrumb" className="page-breadcrumb"><a href="/">Home</a><span>/</span><a href="/shop" onClick={e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(); } }}>All canvases</a><span>/</span><span aria-current="page">{product.title}</span></nav>
    <div className="product-layout"><section aria-label={product.title + ' gallery'} className="product-gallery">
      <div className="product-gallery-main">{image ? <img key={image.src} src={image.src} alt={product.title + ' — ' + image.label} fetchPriority="high" decoding="async" onError={() => { setFailedImages(prev => [...prev, image.src]); setView(0); }}/> : <p>Artwork preview is being updated.</p>}{image && <span className="gallery-view-label">{image.label}</span>}</div>
      <div className="gallery-thumbnails" role="group" aria-label="Choose artwork view">{gallery.map((item, i) => <button type="button" key={item.src} onClick={() => setView(i)} aria-label={'View ' + item.label.toLowerCase()} aria-pressed={image?.src === item.src}><img src={item.src} alt="" loading="lazy" onError={() => { setFailedImages(prev => [...prev, item.src]); setView(0); }}/><span>{item.label}</span></button>)}</div>
      <p className="gallery-note">Room previews are illustrative. Please check the selected canvas dimensions for your space.</p>
    </section><section className="product-purchase" aria-labelledby="product-title">
      <p className="eyebrow">{product.category} · BAGABAY Studio</p><h1 id="product-title">{product.title}</h1><p className="product-subtitle">{product.subtitle}</p>
      <p className="product-price" aria-live="polite">{formatInr(variant.priceInr)}<span>per canvas · delivery included</span></p>
      <div className="product-spec-chips"><span>{variant.dimensionsCm}</span><span>Delivery included</span><span>Ready to hang</span></div>
      {offer && <p className="purchase-note">{formatInr(variant.priceInr - Math.round(variant.priceInr * offer.rate))} for one canvas after the automatic {Math.round(offer.rate * 100)}% offer.</p>}
      <p className="product-description">{product.description}</p>
      <div className="product-size-heading"><h2>Choose your size</h2><span>{variant.dimensionsCm}</span></div>
      <div className="product-sizes" role="group" aria-label="Canvas size">
        {sizes.map(key => <button key={key} type="button" aria-pressed={key === selected} onClick={() => chooseSize(key)}>
          <strong>{dimensions(key, product.canvasFamily).inches}</strong><span>{formatInr((product.variants[keyFor(key)] ?? product.variants[key]).priceInr)}</span>
        </button>)}
      </div>
      {product.canvasFamily && <>
        <h2 className="finish-heading">Canvas finish</h2>
        <div className="finish-options" role="group" aria-label="Canvas finish">
          {(Object.keys(frameNames) as CanvasFrame[]).map(value => <button key={value} type="button" aria-pressed={frame === value} onClick={() => chooseFrame(value)}>{frameNames[value]}</button>)}
        </div>
        {frame !== 'stretched' && <>
          <h2 className="finish-heading">Frame colour</h2>
          <div className="finish-options" role="group" aria-label="Frame colour">
            {(Object.keys(colourNames) as FrameColour[]).map(value => <button key={value} type="button" aria-pressed={colour === value} onClick={() => setColour(value)}><i className={'frame-swatch ' + value} aria-hidden="true"/>{colourNames[value]}</button>)}
          </div>
        </>}
      </>}
      <div className="product-quantity-row"><span>Quantity</span><div className="quantity-control"><button type="button" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(q => Math.max(1,q-1))}><Minus size={16}/></button><span>{quantity}</span><button type="button" aria-label="Increase quantity" disabled={quantity === 20} onClick={() => setQuantity(q => Math.min(20,q+1))}><Plus size={16}/></button></div><button className="wishlist-toggle" type="button" onClick={() => onToggleWishlist(product.id)} aria-pressed={wishlistIds.includes(product.id)} aria-label={wishlistIds.includes(product.id) ? 'Remove from wishlist' : 'Save to wishlist'}><Heart size={19} fill={wishlistIds.includes(product.id) ? 'currentColor' : 'none'}/></button></div>
      <button className="premium-button product-add product-buy-now" type="button" disabled={!variant.inStock} onClick={() => onBuyNow(product.id, size, quantity)}><span>Buy now · {formatInr(variant.priceInr * quantity)}</span><ArrowRight size={18}/></button>
      <button className="premium-button product-add" type="button" disabled={!variant.inStock} onClick={() => { if (variant.inStock) { onAddToCart(product.id,size,quantity); setAdded(true); } }}>{added ? <Check size={18}/> : <ShoppingBag size={18}/>}<span>{!variant.inStock ? 'Currently unavailable' : added ? 'Added to bag' : 'Add to bag · ' + formatInr(variant.priceInr * quantity)}</span></button>
      <p className="purchase-note">Secure online checkout · UPI, cards & more through Razorpay</p>
      <div className="product-reassurance"><span><Truck size={18}/> India delivery included</span><span><PackageCheck size={18}/> Gallery wrapped. Ready to hang.</span></div>
      <details open><summary>Made for your walls</summary><p>{product.paperSpec}</p></details>
      <details><summary>Shipping & care</summary><p>We aim to dispatch within 2 business days of order confirmation. Dust gently with a dry, soft cloth. Avoid moisture and prolonged direct sunlight.</p><a href="/shipping-policy">Read our shipping policy <ArrowRight size={14}/></a></details>
      <details><summary>Damage & replacement</summary><p>If your canvas arrives damaged or defective, contact us within 7 days of delivery. Eligible damage or defects qualify for a replacement or refund.</p><a href="/refund-policy">Read our refund policy <ArrowRight size={14}/></a></details>
    </section></div>
    <div className="product-sticky-bar">
      <div className="product-sticky-price"><span>{formatInr(variant.priceInr * quantity)}</span><small>Delivery included</small></div>
      <button type="button" disabled={!variant.inStock} onClick={() => onBuyNow(product.id, size, quantity)}>{variant.inStock ? 'Buy now' : 'Unavailable'}</button>
    </div>
    <section className="related-products" aria-labelledby="related-heading"><h2 id="related-heading">More art to <em>come home to.</em></h2><div className="catalog-grid">{related.map(p => <CanvasProductCard key={p.id} product={p} isWishlisted={wishlistIds.includes(p.id)} onToggleWishlist={onToggleWishlist} onOpenProduct={onSelectProduct} onAddToCart={onAddToCart}/>)}</div><a href="/shop" className="text-link" onClick={e => { e.preventDefault(); onShop(); }}>All canvases <ArrowRight size={16}/></a></section>
  </div>;
}
