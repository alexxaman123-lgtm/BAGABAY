import { type MouseEvent } from 'react';
import { Heart, Plus } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { startingVariant } from '../catalog/canvasOptions';
import './CollectionRows.css';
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

export function CanvasProductCard({ product, isWishlisted = false, onToggleWishlist, onOpenProduct }: CanvasProductCardProps) {
  const variant = startingVariant(product);
  const badge = product.isBestSeller ? 'Bestseller' : product.isFeatured ? 'Featured' : null;
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (onOpenProduct && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      onOpenProduct(product);
    }
  };
  return <article className="bb-card" data-artwork-card="true">
    <div className="bb-card-media">
      <a className="bb-card-preview" href={productPath(product)} onClick={open} aria-label={'View ' + product.title}>
        <ArtworkImage src={canvas3q(product.imageUrl)} alt={product.title} category={product.category} className="bb-card-image"/>
      </a>
      {badge && <span className="bb-card-badge">{badge}</span>}
      {onToggleWishlist && <button className="bb-card-save" type="button" aria-label={`${isWishlisted ? 'Remove' : 'Save'} ${product.title} ${isWishlisted ? 'from' : 'to'} wishlist`} aria-pressed={isWishlisted} onClick={() => onToggleWishlist(product.id)}><Heart size={16} fill={isWishlisted ? 'currentColor' : 'none'}/></button>}
      <a className="bb-card-plus" href={productPath(product)} onClick={open} aria-label={'Choose options for ' + product.title}><Plus size={18}/></a>
    </div>
    <div className="bb-card-body">
      <h3><a href={productPath(product)} onClick={open}>{product.title}</a></h3>
      <p className="bb-card-subtitle">{product.subtitle}</p>
      <p className="bb-card-price"><span>From</span> {formatInr(variant.priceInr)}</p>
    </div>
  </article>;
}
