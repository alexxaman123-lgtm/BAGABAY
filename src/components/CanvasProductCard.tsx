import { useState, type MouseEvent } from 'react';
import { Heart } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { startingVariant } from '../catalog/canvasOptions';
import './CollectionRows.css';
import { productPath } from '../utils/seo';
import { validateSafeImageUrl } from '../utils/sanitize';
import { WallCanvas } from '../gallery/WallCanvas';
import { ArtworkImage } from './ArtworkImage';

interface CanvasProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (id: string) => void;
  onOpenProduct?: (product: Product) => void;
  onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void;
}

export function CanvasProductCard({ product, isWishlisted = false, onToggleWishlist, onOpenProduct, onAddToCart }: CanvasProductCardProps) {
  const sizes = Object.values(product.variants).filter(variant => !variant.size.includes('-'));
  const [selectedSize, setSelectedSize] = useState<PrintSizeKey>(() => startingVariant(product).size);
  const variant = sizes.find(option => option.size === selectedSize) ?? sizes.find(option => option.inStock) ?? startingVariant(product);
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
        {validateSafeImageUrl(product.imageUrl) && !/^(slot|svg):/.test(product.imageUrl)
          ? <WallCanvas src={product.imageUrl} alt={product.title} family={product.canvasFamily}/>
          : <ArtworkImage src={product.imageUrl} alt={product.title} category={product.category} className="bb-card-image"/>}
      </a>
      {badge && <span className="bb-card-badge">{badge}</span>}
      {onToggleWishlist && <button className="bb-card-save" type="button" aria-label={`${isWishlisted ? 'Remove' : 'Save'} ${product.title} ${isWishlisted ? 'from' : 'to'} wishlist`} aria-pressed={isWishlisted} onClick={() => onToggleWishlist(product.id)}><Heart size={14} fill={isWishlisted ? 'currentColor' : 'none'}/></button>}
    </div>
    <div className="bb-card-body">
      <h3><a href={productPath(product)} onClick={open}>{product.title}</a></h3>
      <p className="bb-card-subtitle">{product.subtitle}</p>
      <p className="bb-card-price">{formatInr(variant.priceInr)}</p>
      <div className="bb-card-purchase">
        <label>
          <span>Canvas size</span>
          <select aria-label={`Canvas size for ${product.title}`} value={variant.size}
            onChange={event => setSelectedSize(event.target.value as PrintSizeKey)}>
            {sizes.map(option => <option key={option.size} value={option.size} disabled={!option.inStock}>
              {option.label.split(' · ')[0]}{option.inStock ? '' : ' · Sold out'}
            </option>)}
          </select>
        </label>
        <button className="bb-card-add" type="button" disabled={!variant.inStock}
          aria-label={`Add ${product.title} to cart · ${variant.label}`}
          onClick={() => onAddToCart(product.id, variant.size, 1)}>
          {variant.inStock ? 'Add to cart' : 'Sold out'}
        </button>
      </div>
    </div>
  </article>;
}
