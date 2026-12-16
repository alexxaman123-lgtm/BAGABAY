import { ArrowRight } from 'lucide-react';
import { canvas3q } from '../utils/mockups';
import type { Product } from '../types/commerce';

const COLLECTIONS = [
  { category: 'God Artworks', slug: 'gods', title: 'Gods' },
  { category: 'Religious Artworks', slug: 'divine', title: 'Divine art' },
  { category: 'Astrological Artworks', slug: 'zodiac', title: 'Zodiac' },
];

export function CategoryShowcase({ products, onShop }: { products: Product[]; onShop: (collection?: string) => void }) {
  // Lead with artwork the bestsellers above have not already shown.
  const shown = new Set(products.filter(p => p.isBestSeller).slice(0, 6).map(p => p.id));
  return <section className="home-collections" id="collections" aria-labelledby="collections-heading">
    <div className="home-head">
      <h2 id="collections-heading">Shop by collection</h2>
      <a href="/shop" onClick={event => { if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); onShop(); } }}>View all <ArrowRight size={16} /></a>
    </div>
    <div className="collection-links">
      {COLLECTIONS.map(({ category, slug, title }) => {
        const items = products.filter(p => p.status === 'active' && p.category === category);
        const lead = items.find(p => !shown.has(p.id)) ?? items[0];
        if (!lead) return null;
        return <a key={slug} href={`/shop?c=${slug}`} onClick={event => { if (!event.metaKey && !event.ctrlKey) { event.preventDefault(); onShop(slug); } }}>
          <span className="collection-image"><img src={canvas3q(lead.imageUrl)} alt="" loading="lazy" decoding="async" /></span>
          <strong>{title}<ArrowRight size={18} aria-hidden="true" /></strong>
          <span className="collection-count">{items.length} {items.length === 1 ? 'canvas' : 'canvases'}</span>
        </a>;
      })}
    </div>
  </section>;
}
