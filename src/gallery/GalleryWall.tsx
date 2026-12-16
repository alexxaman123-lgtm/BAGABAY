import { useEffect, type CSSProperties, type MouseEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { canvasSizes, dimensions, startingVariant } from '../catalog/canvasOptions';
import type { Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { productPath } from '../utils/seo';
import { printedSize } from './flight';
import { WallCanvas } from './WallCanvas';
import { useLit } from './useLit';

export const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
const GAP = 24, HUNG = 5;
const RATIO = { portrait: .715, landscape: 1.5, square: 1 };

/** Real centimetres for each canvas on the wall. Large and medium sizes alternate, as a curator would hang them. */
function hang(products: Product[]) {
  return products.map((product, index) => {
    const family = product.canvasFamily ?? 'portrait', sizes = canvasSizes(family);
    const size = sizes[Math.max(0, sizes.length - (index % 2 ? 2 : 1))];
    const [width, height] = dimensions(size, family).cm.split(' × ').map(parseFloat);
    return { product, family, size: dimensions(size, family).inches, ...printedSize(RATIO[family], width, height) };
  });
}

/** One collection, hung at true relative scale along a shared centre line. */
export function GalleryWall({ id, title, products, featuredElsewhere, onOpen, onViewAll }: {
  id: string; title: string; products: Product[]; featuredElsewhere: Set<string>; onOpen: (product: Product) => void; onViewAll: () => void;
}) {
  const ref = useLit<HTMLElement>();
  const works = hang([...products].sort((a, b) => Number(featuredElsewhere.has(a.id)) - Number(featuredElsewhere.has(b.id))).slice(0, HUNG));
  const total = works.reduce((sum, work) => sum + work.width, 0) + GAP * (works.length - 1);

  // Walking past: the viewpoint shifts with the scroll, so the wrapped top and bottom edges come in and out of sight.
  useEffect(() => {
    const section = ref.current;
    if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, near = false;
    const look = () => {
      frame = 0;
      const box = section.getBoundingClientRect();
      section.style.setProperty('--eye', `${Math.round(innerHeight / 2 - box.top)}px`);
    };
    const scroll = () => { if (near && !frame) frame = requestAnimationFrame(look); };
    const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; scroll(); });
    observer.observe(section);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('scroll', scroll); };
  }, [ref]);

  if (!works.length) return null;
  return <section className="gw" id={id} ref={ref} aria-labelledby={`${id}-heading`} style={{ '--total': total, '--gap': GAP } as CSSProperties}>
    <i className="gw-light" aria-hidden="true" />
    <div className="gw-head">
      <h2 id={`${id}-heading`}>{title}</h2>
      <a href={`/shop?c=${id}`} onClick={event => { if (plainClick(event)) { event.preventDefault(); onViewAll(); } }}>View all {products.length} <ArrowRight size={16} aria-hidden="true" /></a>
    </div>
    <div className="gw-hang">
      {works.map(({ product, family, size, width }, index) => <figure key={product.id} style={{ '--cm-w': width, '--i': index } as CSSProperties}>
        <a className="gw-art" href={productPath(product)} aria-label={`${product.title}, shown at ${size}`} onClick={event => { if (plainClick(event)) { event.preventDefault(); onOpen(product); } }}>
          <WallCanvas src={product.imageUrl} family={family} />
        </a>
        <figcaption aria-hidden="true"><span>{product.title.replace(/ (Stretched )?Canvas$/, '')}</span><small>From {formatInr(startingVariant(product).priceInr)}</small></figcaption>
      </figure>)}
    </div>
  </section>;
}
