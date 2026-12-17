import type { CSSProperties } from 'react';
import { CanvasProductCard } from '../components/CanvasProductCard';
import type { Product } from '../types/commerce';
import { byShape } from './arrange';

/** Works across a wide screen, by shape. Up to four works share one row; phones always hang two. */
const WIDE = { portrait: 4, square: 4, landscape: 3 };

interface ArtGridProps { products: Product[]; onOpenProduct: (product: Product) => void; wishlistIds?: string[]; onToggleWishlist?: (id: string) => void }

/** A wall of canvases: rows of one shape, equal sizes, names on one line. The last work of an odd group hangs in the centre. */
export function ArtGrid({ products, onOpenProduct, wishlistIds = [], onToggleWishlist }: ArtGridProps) {
  return <div className="art-wall">
    {byShape(products).map(({ family, works }) => <div key={family} className="art-row" data-family={family} style={{ '--wide': works.length <= 4 ? Math.max(2, works.length) : WIDE[family] } as CSSProperties}>
      {works.map(product => <CanvasProductCard key={product.id} product={product} isWishlisted={wishlistIds.includes(product.id)} onToggleWishlist={onToggleWishlist} onOpenProduct={onOpenProduct} />)}
    </div>)}
  </div>;
}
