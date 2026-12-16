import { useEffect, useRef } from 'react';
import { artworkAlt, findBySlug } from '../catalog/editorial';
import { plainClick } from '../gallery/plainClick';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';

const ARTWORK = 'sacred-kashi-ghats-sunrise-canvas';

/**
 * One sunlit room between the collections and the footer. The room, the canvas, the light and the foliage in front sit at
 * different depths and drift apart slowly as the page scrolls. With reduced motion it is a still photograph.
 */
export function ParallaxRoom({ products, onOpen, onExplore }: { products: Product[]; onOpen: (product: Product) => void; onExplore: () => void }) {
  const root = useRef<HTMLElement>(null);
  const product = findBySlug(products, ARTWORK) ?? products.find(p => p.canvasFamily === 'landscape');

  useEffect(() => {
    const section = root.current;
    if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, near = false, shown = 2;
    const draw = () => {
      frame = 0;
      const box = section.getBoundingClientRect(), p = Math.max(-1, Math.min(1, (box.top + box.height / 2 - innerHeight / 2) / ((innerHeight + box.height) / 2)));
      if (Math.abs(p - shown) > .0005) { shown = p; section.style.setProperty('--p', p.toFixed(4)); }
    };
    const scroll = () => { if (near && !frame) frame = requestAnimationFrame(draw); };
    const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; section.toggleAttribute('data-near', near); scroll(); }, { rootMargin: '20% 0px' });
    observer.observe(section);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('scroll', scroll); window.removeEventListener('resize', scroll); };
  }, []);

  return <section className="px" ref={root} aria-labelledby="px-heading">
    <div className="px-copy">
      <h2 id="px-heading">Art that transforms your space.</h2>
      <a href="/shop" onClick={event => { if (plainClick(event)) { event.preventDefault(); onExplore(); } }}>Explore the Collection</a>
    </div>
    <div className="px-window">
      <div className="px-scene">
        <picture><source type="image/avif" srcSet="/assets/rooms/courtyard.avif" /><img className="px-room" src="/assets/rooms/courtyard.webp" alt="" loading="lazy" decoding="async" width={1376} height={768} /></picture>
        {product && <a className="px-art" href={productPath(product)} onClick={event => { if (plainClick(event)) { event.preventDefault(); onOpen(product); } }} aria-label={'View ' + artworkAlt(product)}>
          <img src={product.imageUrl} alt={artworkAlt(product)} loading="lazy" decoding="async" />
        </a>}
      </div>
      <i className="px-sun" aria-hidden="true" />
      <img className="px-leaves" src="/assets/rooms/foliage.webp" alt="" loading="lazy" decoding="async" />
    </div>
  </section>;
}
