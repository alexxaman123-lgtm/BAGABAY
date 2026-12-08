import { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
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

export const RAIL_LIMIT = 10;

export function ProductRail({ id, title, allLabel, products, wishlistIds, onToggleWishlist, onOpenProduct, onAddToCart, onViewAll }: ProductRailProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  if (products.length === 0) return null;
  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  return (
    <section className="product-rail" aria-labelledby={`${id}-heading`}>
      <div className="product-rail-inner">
        <div className="product-rail-head">
          <h2 id={`${id}-heading`}>{title}</h2>
          <div className="product-rail-arrows">
            <button type="button" aria-label={`Previous ${title}`} onClick={() => scrollBy(-1)}><ChevronLeft size={18} /></button>
            <button type="button" aria-label={`Next ${title}`} onClick={() => scrollBy(1)}><ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="product-rail-track" ref={trackRef} tabIndex={0} role="group" aria-label={`${title}, swipe for more`}>
          {products.slice(0, RAIL_LIMIT).map((product) => (
            <div className="product-rail-item" key={product.id}>
              <CanvasProductCard
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onOpenProduct={onOpenProduct}
                onAddToCart={onAddToCart}
              />
            </div>
          ))}
          <a href="/shop" className="product-rail-end" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onViewAll(); } }}>
            <span>{allLabel}</span><ArrowRight size={18} />
          </a>
        </div>
        <a href="/shop" className="product-rail-all" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onViewAll(); } }}>
          {allLabel} <ArrowRight size={14} />
        </a>
      </div>
    </section>
  );
}
