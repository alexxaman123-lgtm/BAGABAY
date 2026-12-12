import { ArrowRight } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { CanvasProductCard } from './CanvasProductCard';

interface ProductRailProps {
  id: string;
  title: string;
  allLabel: string;
  products: Product[];
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void;
  onViewAll: () => void;
}

export function ProductRail({ id, title, allLabel, products, wishlistIds, onToggleWishlist, onOpenProduct, onAddToCart, onViewAll }: ProductRailProps) {
  if (!products.length) return null;
  return (
    <section className="product-rail" aria-labelledby={`${id}-heading`}>
      <div className="product-rail-inner">
        <div className="product-rail-head">
          <h2 id={`${id}-heading`}>{title}</h2>
          <a href="/shop" className="product-rail-all" aria-label={allLabel} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onViewAll(); } }}>
            Discover more <ArrowRight size={14} />
          </a>
        </div>
        <div className="collection-list">
          {products.map((product) => (
            <CanvasProductCard key={product.id}
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onOpenProduct={onOpenProduct}
                onAddToCart={onAddToCart}
              />
          ))}
        </div>
      </div>
    </section>
  );
}
