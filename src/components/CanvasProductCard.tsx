import { type MouseEvent } from 'react';
import { Heart } from 'lucide-react';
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
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (onOpenProduct && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      onOpenProduct(product);
    }
  };
  return <article className="collection-row" data-artwork-card="true">
    <a className="collection-preview" href={productPath(product)} onClick={open} aria-label={'View ' + product.title}>
      <ArtworkImage src={canvas3q(product.imageUrl)} alt={product.title} category={product.category} className="collection-image"/>
    </a>
    <div className="collection-description">
      <p>{product.category}</p>
      <h3><a href={productPath(product)} onClick={open}>{product.title}</a></h3>
      <span>{product.subtitle}</span>
    </div>
    <div className="collection-buy">
      <p>From {formatInr(variant.priceInr)}</p>
      <a href={productPath(product)} onClick={open}>Choose options <span aria-hidden="true">↗</span></a>
    </div>
    {onToggleWishlist && <button className="collection-save" type="button" aria-label={`${isWishlisted ? 'Remove' : 'Save'} ${product.title} ${isWishlisted ? 'from' : 'to'} wishlist`} aria-pressed={isWishlisted} onClick={() => onToggleWishlist(product.id)}><Heart size={16} fill={isWishlisted ? 'currentColor' : 'none'}/></button>}
  </article>;
}
