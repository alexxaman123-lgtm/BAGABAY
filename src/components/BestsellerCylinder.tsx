import { useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { CanvasProductCard } from './CanvasProductCard';
import './BestsellerCylinder.css';

interface BestsellerCylinderProps {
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

const LIMIT = 6;
function relativePosition(index: number, current: number, count: number) {
  const forward = (index - current + count) % count;
  return forward > count / 2 ? forward - count : forward;
}

export function BestsellerCylinder({ id, title, allLabel, products, wishlistIds, onToggleWishlist, onOpenProduct, onAddToCart, onViewAll }: BestsellerCylinderProps) {
  const featured = products.slice(0, LIMIT);
  const [activeId, setActiveId] = useState<string | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const count = featured.length;
  if (!count) return null;

  const active = Math.max(0, featured.findIndex(p => p.id === activeId));
  const move = (direction: number) => setActiveId(current => {
    const index = Math.max(0, featured.findIndex(p => p.id === current));
    return featured[(index + direction + count) % count].id;
  });

  return (
    <section className="product-rail bb-cylinder" aria-labelledby={id + '-heading'} aria-roledescription="carousel">
      <div className="product-rail-inner bb-cylinder-inner">
        <div className="product-rail-head bb-cylinder-head">
          <div>
            <p className="bb-cylinder-kicker">The curated edit</p>
            <h2 id={id + '-heading'}>{title}</h2>
          </div>
          {count > 1 && <div className="bb-cylinder-controls">
            <button type="button" onClick={() => move(-1)} aria-label="Previous bestseller"><ChevronLeft size={20}/></button>
            <button type="button" onClick={() => move(1)} aria-label="Next bestseller"><ChevronRight size={20}/></button>
          </div>}
        </div>
        <div className="bb-cylinder-stage" tabIndex={count > 1 ? 0 : undefined} role="group" aria-label="Bestselling artworks. Swipe or use the left and right arrow keys."
          onKeyDown={e => {
            if (e.target !== e.currentTarget || count < 2) return;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              move(e.key === 'ArrowLeft' ? -1 : 1);
            }
          }}
          onPointerDown={e => {
            if (count > 1 && e.isPrimary && (e.pointerType === 'touch' || e.pointerType === 'pen')) gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onPointerCancel={() => { gesture.current = null; }}
          onPointerUp={e => {
            const start = gesture.current;
            gesture.current = null;
            if (!start || start.id !== e.pointerId) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.25) {
              suppressClickUntil.current = Date.now() + 400;
              move(dx < 0 ? 1 : -1);
            }
          }}
          onClickCapture={e => {
            if (Date.now() < suppressClickUntil.current) { e.preventDefault(); e.stopPropagation(); }
          }}
        >
          {featured.map((product, index) => {
            const offset = relativePosition(index, active, count);
            const distance = Math.abs(offset);
            const front = offset === 0;
            // Position cards on a circular arc, rather than scaling a flat slider.
            // Use a bounded visible arc so artwork faces always point toward viewers.
            const angle = Math.max(-2, Math.min(2, offset)) * 42;
            const radians = angle * Math.PI / 180;
            const style = {
              '--bb-x': Math.sin(radians).toFixed(4),
              '--bb-z': (Math.cos(radians) - 1).toFixed(4),
              '--bb-yaw': angle + 'deg',
              zIndex: 10 - distance,
            } as CSSProperties;
            return <div key={product.id} className="bb-cylinder-slide" data-distance={distance} data-front={front} style={style}
              role="group" aria-roledescription="slide" aria-label={index + 1 + ' of ' + count + ': ' + product.title} aria-hidden={!front}>
              <div className="bb-cylinder-card" inert={!front}>
                <CanvasProductCard product={product} isWishlisted={wishlistIds.includes(product.id)} onToggleWishlist={onToggleWishlist}
                  onOpenProduct={onOpenProduct} onAddToCart={onAddToCart}/>
              </div>
              {!front && distance <= 2 && <button type="button" tabIndex={-1} aria-hidden="true" className="bb-cylinder-select" onClick={() => setActiveId(product.id)} aria-label={'Bring ' + product.title + ' to the front'}/>}
            </div>;
          })}
        </div>
        <div className="bb-cylinder-footer">
          {count > 1 && <div className="bb-cylinder-pagination" role="group" aria-label="Select bestseller">
            {featured.map((product, index) => <button key={product.id} type="button" aria-label={'Show ' + product.title} aria-current={index === active ? 'true' : undefined} onClick={() => setActiveId(product.id)}><span/></button>)}
          </div>}
          <p className="bb-cylinder-counter" aria-live="polite" aria-atomic="true"><span className="sr-only">{featured[active].title}, </span>{String(active + 1).padStart(2, '0')} <span>/</span> {String(count).padStart(2, '0')}</p>
          <a href="/shop?c=bestsellers" className="product-rail-all" onClick={e => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); onViewAll(); }
          }}>{allLabel} <ArrowRight size={14}/></a>
        </div>
      </div>
    </section>
  );
}
