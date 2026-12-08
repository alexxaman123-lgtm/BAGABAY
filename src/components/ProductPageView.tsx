import { canvas3q } from '../utils/mockups';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Heart, Minus, Plus, ShoppingBag, Truck, PackageCheck } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { CanvasProductCard } from './CanvasProductCard';

interface Props { product: Product; products: Product[]; wishlistIds: string[]; onToggleWishlist: (id: string) => void; onSelectProduct: (product: Product) => void; onShop: () => void; onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void; onBuyNow: (id: string, size: PrintSizeKey, quantity: number) => void; }
export function ProductPageView({ product, products, wishlistIds, onToggleWishlist, onSelectProduct, onShop, onAddToCart, onBuyNow }: Props) {
  const sizes: PrintSizeKey[] = ['8x12', '16x20', '20x30'];
  const [size, setSize] = useState<PrintSizeKey>(() => sizes.find(s => product.variants[s].inStock) ?? '8x12');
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
  const variant = product.variants[size];
  const related = products.filter(p => p.id !== product.id && p.status === 'active').sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0, 4);
  return <div className="product-page premium-content">
    <nav aria-label="Breadcrumb" className="page-breadcrumb"><a href="/">Home</a><span>/</span><a href="/shop" onClick={e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(); } }}>All canvases</a><span>/</span><span aria-current="page">{product.title}</span></nav>
    <div className="product-layout"><section aria-label={product.title + ' gallery'} className="product-gallery">
      <div className="product-gallery-main">{image ? <img key={image.src} src={image.src} alt={product.title + ' — ' + image.label} fetchPriority="high" decoding="async" onError={() => { setFailedImages(prev => [...prev, image.src]); setView(0); }}/> : <p>Artwork preview is being updated.</p>}{image && <span className="gallery-view-label">{image.label}</span>}</div>
      <div className="gallery-thumbnails" role="group" aria-label="Choose artwork view">{gallery.map((item, i) => <button type="button" key={item.src} onClick={() => setView(i)} aria-label={'View ' + item.label.toLowerCase()} aria-pressed={image?.src === item.src}><img src={item.src} alt="" loading="lazy" onError={() => { setFailedImages(prev => [...prev, item.src]); setView(0); }}/><span>{item.label}</span></button>)}</div>
      <p className="gallery-note">Room previews are illustrative. Please check the selected canvas dimensions for your space.</p>
    </section><section className="product-purchase" aria-labelledby="product-title">
      <p className="eyebrow">{product.category} · BagaBay Studio</p><h1 id="product-title">{product.title}</h1><p className="product-subtitle">{product.subtitle}</p>
      <p className="product-price" aria-live="polite">{formatInr(variant.priceInr)}<span>per canvas</span></p><p className="product-description">{product.description}</p>
      <div className="product-size-heading"><h2>Choose your size</h2><span>{PRINT_SIZE_SPECS[size].dimensionsCm}</span></div>
      <div className="product-sizes" role="group" aria-label="Canvas size">{sizes.map(key => <button key={key} type="button" disabled={!product.variants[key].inStock} aria-pressed={key === size} onClick={() => setSize(key)}><strong>{PRINT_SIZE_SPECS[key].shortLabel}</strong><span>{formatInr(product.variants[key].priceInr)}</span>{!product.variants[key].inStock && <small>Sold out</small>}</button>)}</div>
      <div className="product-quantity-row"><span>Quantity</span><div className="quantity-control"><button type="button" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(q => Math.max(1,q-1))}><Minus size={16}/></button><span>{quantity}</span><button type="button" aria-label="Increase quantity" disabled={quantity === 20} onClick={() => setQuantity(q => Math.min(20,q+1))}><Plus size={16}/></button></div><button className="wishlist-toggle" type="button" onClick={() => onToggleWishlist(product.id)} aria-pressed={wishlistIds.includes(product.id)} aria-label={wishlistIds.includes(product.id) ? 'Remove from wishlist' : 'Save to wishlist'}><Heart size={19} fill={wishlistIds.includes(product.id) ? 'currentColor' : 'none'}/></button></div>
      <button className="premium-button product-add product-buy-now" type="button" disabled={!variant.inStock} onClick={() => onBuyNow(product.id, size, quantity)}><span>Buy now · {formatInr(variant.priceInr * quantity)}</span><ArrowRight size={18}/></button>
      <button className="premium-button product-add" type="button" disabled={!variant.inStock} onClick={() => { if (variant.inStock) { onAddToCart(product.id,size,quantity); setAdded(true); } }}>{added ? <Check size={18}/> : <ShoppingBag size={18}/>}<span>{!variant.inStock ? 'Currently unavailable' : added ? 'Added to bag' : 'Add to bag · ' + formatInr(variant.priceInr * quantity)}</span></button>
      <p className="purchase-note">Secure online checkout · UPI, cards & more through Razorpay</p>
      <div className="product-reassurance"><span><Truck size={18}/> Free India delivery above ₹1,499</span><span><PackageCheck size={18}/> Gallery wrapped. Ready to hang.</span></div>
      <details open><summary>Made for your walls</summary><p>{product.paperSpec}</p></details>
      <details><summary>Shipping & care</summary><p>We aim to dispatch within 2 business days of order confirmation. Dust gently with a dry, soft cloth. Avoid moisture and prolonged direct sunlight.</p><a href="/shipping-policy">Read our shipping policy <ArrowRight size={14}/></a></details>
      <details><summary>Damage & replacement</summary><p>If your canvas arrives damaged or defective, contact us within 7 days of delivery. Eligible damage or defects qualify for a replacement or refund.</p><a href="/refund-policy">Read our refund policy <ArrowRight size={14}/></a></details>
    </section></div>
    <section className="related-products" aria-labelledby="related-heading"><h2 id="related-heading">More art to <em>come home to.</em></h2><div className="catalog-grid">{related.map(p => <CanvasProductCard key={p.id} product={p} isWishlisted={wishlistIds.includes(p.id)} onToggleWishlist={onToggleWishlist} onOpenProduct={onSelectProduct} onAddToCart={onAddToCart}/>)}</div><a href="/shop" className="text-link" onClick={e => { e.preventDefault(); onShop(); }}>All canvases <ArrowRight size={16}/></a></section>
  </div>;
}
