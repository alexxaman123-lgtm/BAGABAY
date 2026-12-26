import type { MouseEvent } from 'react';
import { LiquidHeart } from './motion/LiquidHeart';
import type { Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { startingVariant } from '../catalog/canvasOptions';
import { artworkAlt, displayName } from '../catalog/editorial';
import { productPath } from '../utils/seo';
import { validateSafeImageUrl } from '../utils/sanitize';
import { plainClick } from '../gallery/plainClick';
import { WallCanvas } from '../gallery/WallCanvas';
import { ArtworkImage } from './ArtworkImage';
import { Mrp } from './Mrp';

interface CanvasProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (id: string) => void;
  onOpenProduct?: (product: Product) => void;
}

/**
 * One artwork in a collection. Every card has the same display area and every canvas is centred in it, so portrait,
 * square and landscape work share one centre line and their names share one baseline.
 */
export function CanvasProductCard({ product, isWishlisted = false, onToggleWishlist, onOpenProduct }: CanvasProductCardProps) {
  const name = displayName(product), href = productPath(product), family = product.canvasFamily ?? 'portrait', start = startingVariant(product);
  const open = (event: MouseEvent<HTMLAnchorElement>) => { if (onOpenProduct && plainClick(event)) { event.preventDefault(); onOpenProduct(product); } };
  return <article className="art-card" data-artwork-card="true" data-family={family}>
    <a className="art-card-frame" href={href} onClick={open} aria-label={'View ' + name} tabIndex={-1}>
      {validateSafeImageUrl(product.imageUrl) && !/^(slot|svg):/.test(product.imageUrl)
        ? <WallCanvas src={product.imageUrl} alt={artworkAlt(product)} family={family} sizes="(max-width: 767px) 44vw, (max-width: 1100px) 24vw, 240px" />
        : <ArtworkImage src={product.imageUrl} alt={artworkAlt(product)} category={product.category} className="art-card-image" />}
    </a>
    <div className="art-card-text">
      <h3><a href={href} onClick={open}>{name}</a></h3>
      <p>From {formatInr(start.priceInr)}<Mrp variant={start} /></p>
    </div>
    {onToggleWishlist && <button className="art-card-save" type="button" aria-label={`${isWishlisted ? 'Remove' : 'Save'} ${name} ${isWishlisted ? 'from' : 'to'} wishlist`} aria-pressed={isWishlisted} onClick={() => onToggleWishlist(product.id)}><LiquidHeart size={15} saved={isWishlisted} /></button>}
  </article>;
}
