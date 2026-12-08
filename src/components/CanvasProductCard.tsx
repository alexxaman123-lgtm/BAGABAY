import { useEffect, useState, type MouseEvent } from 'react';
import { Check, Heart, ShoppingBag } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { productPath } from '../utils/seo';
import { canvas3q } from '../utils/mockups';
import { ArtworkImage } from './ArtworkImage';

interface CanvasProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (id: string) => void;
  onOpenProduct?: (product: Product) => void;
  onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void;
}

export function CanvasProductCard({ product, isWishlisted = false, onToggleWishlist, onOpenProduct, onAddToCart }: CanvasProductCardProps) {
  const sizes: PrintSizeKey[] = ['8x12', '16x20', '20x30'];
  const [size, setSize] = useState<PrintSizeKey>(() => sizes.find(s => product.variants[s].inStock) ?? '8x12');
  const [added, setAdded] = useState(false);
  useEffect(() => { if (!added) return; const timer = window.setTimeout(() => setAdded(false), 1200); return () => window.clearTimeout(timer); }, [added]);
  const open = (e: MouseEvent<HTMLAnchorElement>) => { if (onOpenProduct && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); onOpenProduct(product); } };
  const variant = product.variants[size];
  return <article className="canvas-card" data-artwork-card="true"><div className="canvas-card-image"><a href={productPath(product)} onClick={open} aria-label={`View ${product.title}`}><ArtworkImage src={canvas3q(product.imageUrl)} alt={product.title} category={product.category} className="canvas-card-art"/></a>{onToggleWishlist && <button type="button" className="canvas-wishlist" aria-label={`${isWishlisted ? 'Remove' : 'Save'} ${product.title} ${isWishlisted ? 'from' : 'to'} wishlist`} aria-pressed={isWishlisted} onClick={() => onToggleWishlist(product.id)}><Heart size={17} fill={isWishlisted ? 'currentColor' : 'none'}/></button>}<a href={productPath(product)} onClick={open} className="canvas-view-link">View artwork & room previews ↗</a></div><p className="canvas-category">{product.category}</p><h3><a href={productPath(product)} onClick={open}>{product.title}</a></h3><p className="canvas-price" aria-live="polite">{formatInr(variant.priceInr)}<span>{PRINT_SIZE_SPECS[size].dimensionsCm}</span></p><div className="canvas-sizes" role="group" aria-label={`Select canvas size for ${product.title}`}>{sizes.map(key => <button key={key} type="button" disabled={!product.variants[key].inStock} aria-pressed={size === key} aria-label={`${PRINT_SIZE_SPECS[key].label} (${formatInr(product.variants[key].priceInr)}) for ${product.title}`} onClick={() => setSize(key)}>{PRINT_SIZE_SPECS[key].shortLabel}</button>)}</div><button className="canvas-add" type="button" disabled={!variant.inStock} aria-label={`Add ${product.title} (${PRINT_SIZE_SPECS[size].label}) to cart`} onClick={() => { onAddToCart(product.id, size, 1); setAdded(true); }}>{added ? <Check size={15}/> : <ShoppingBag size={15}/>} {variant.inStock ? added ? 'Added to bag' : 'Add to bag' : 'Sold out'}</button></article>;
}
