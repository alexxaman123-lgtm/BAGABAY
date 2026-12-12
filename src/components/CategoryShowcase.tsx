import { canvas3q } from '../utils/mockups';
import type { Product } from '../types/commerce';

const CATEGORIES = [
  { key: 'God Artworks', slug: 'gods', label: 'Canvases', title: 'Gods' },
  { key: 'Astrological Artworks', slug: 'zodiac', label: 'Paintings', title: 'Zodiac' },
  { key: 'Religious Artworks', slug: 'divine', label: 'Wall Art', title: 'Divine art' },
];

export function CategoryShowcase({ products, onShop }: { products: Product[]; onShop: (collection?: string) => void }) {
  return (
    <section className="category-showcase" aria-label="Shop by category">
      <div className="category-inner">
        <div className="category-head">
          <h2>Shop by category</h2>
          <a href="/shop" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(); } }}>View all</a>
        </div>
        <div className="category-grid">
          {CATEGORIES.map((c) => {
            const items = products.filter((p) => p.status === 'active' && p.category === c.key);
            const lead = items.find((p) => p.isFeatured) ?? items[0];
            return (
              <a key={c.key} href={`/shop?c=${c.slug}`} className="category-card" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(c.slug); } }}>
                <span className="category-art">{lead && <img src={canvas3q(lead.imageUrl)} alt={lead.title} decoding="async" />}</span>
                <span className="category-overlay">
                  <strong className="category-title">{c.title}</strong>
                  <span className="category-label">{c.label} · Shop now</span>
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
