import type { MouseEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { CanvasProductCard } from '../components/CanvasProductCard';
import { plainClick } from './plainClick';
import { useLit } from './useLit';

const HUNG = 5;

/** One collection on the home page: five works on a shared centre line, with the rest a tap away. */
export function GalleryWall({ id, title, products, featuredElsewhere, onOpen, onViewAll }: {
  id: string; title: string; products: Product[]; featuredElsewhere: Set<string>; onOpen: (product: Product) => void; onViewAll: () => void;
}) {
  const ref = useLit<HTMLElement>();
  const works = [...products].sort((a, b) => Number(featuredElsewhere.has(a.id)) - Number(featuredElsewhere.has(b.id))).slice(0, HUNG);
  if (!works.length) return null;
  const all = { href: `/shop?c=${id}`, onClick: (event: MouseEvent) => { if (plainClick(event)) { event.preventDefault(); onViewAll(); } } };
  return <section className="gw" id={id} ref={ref} aria-labelledby={`${id}-heading`}>
    <div className="gw-head">
      <h2 id={`${id}-heading`}>{title}</h2>
      <a {...all}>View all <ArrowRight size={16} aria-hidden="true" /></a>
    </div>
    <div className="gw-hang">
      {works.map(product => <CanvasProductCard key={product.id} product={product} onOpenProduct={onOpen} />)}
      <a className="gw-more" {...all} tabIndex={-1} aria-hidden="true"><span>All {products.length}<ArrowRight size={16} /></span></a>
    </div>
  </section>;
}
