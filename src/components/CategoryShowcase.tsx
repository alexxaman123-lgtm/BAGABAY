import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';

const CATEGORIES = [
  { key: 'God Artworks', label: 'Canvases', title: 'Divine Canvases', text: 'Deities and sacred imagery, gallery wrapped and ready to hang.' },
  { key: 'Astrological Artworks', label: 'Paintings', title: 'Zodiac Paintings', text: 'Original astrological art, designed in-house for your space.' },
  { key: 'Religious Artworks', label: 'Wall Art', title: 'Sacred Wall Art', text: 'Devotional and folk-inspired pieces that bring calm to a room.' },
];

export function CategoryShowcase({ products, onShop }: { products: Product[]; onShop: () => void }) {
  return (
    <section className="category-showcase" aria-labelledby="category-heading">
      <div className="category-inner">
        <p className="eyebrow">Shop by category</p>
        <h2 id="category-heading">Canvases. Paintings. <em>Wall art.</em></h2>
        <div className="category-grid">
          {CATEGORIES.map((c) => {
            const items = products.filter((p) => p.status === 'active' && p.category === c.key);
            const lead = items.find((p) => p.isFeatured) ?? items[0];
            return (
              <a key={c.key} href="/shop" className="category-card" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(); } }}>
                <span className="category-art">{lead && <img src={lead.imageUrl} alt={lead.title} decoding="async" />}</span>
                <strong className="category-label">{c.label}</strong>
                <span className="category-title">{c.title}</span>
                <span className="category-text">{c.text}</span>
                <span className="category-link">Shop {c.label.toLowerCase()} <ArrowRight size={14} /></span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
