import { useState } from 'react';
import { startingVariant } from '../catalog/canvasOptions';
import { collectionPath, publishedCollections } from '../data/collections';
import type { Product } from '../types/commerce';
import { SHOP_INTRO } from '../utils/seo';
import { ArtGrid } from '../gallery/ArtGrid';
import { CollectionIndex } from './CollectionIndex';

const FILTERS = [['All', 'All', 'All canvases'], ['Best sellers', 'Best sellers', 'Best sellers'], ['God Artworks', 'Gods', 'Gods'], ['Religious Artworks', 'Divine art', 'Divine art'], ['Astrological Artworks', 'Zodiac', 'Zodiac'], ['Nature Artworks', 'Nature', 'Animals and nature'], ['Modern Artworks', 'Modern art', 'Modern art'], ['Love Artworks', 'Love', 'Love and couples']] as const;
const FROM_QUERY: Record<string, string> = { bestsellers: 'Best sellers', gods: 'God Artworks', divine: 'Religious Artworks', zodiac: 'Astrological Artworks', nature: 'Nature Artworks', modern: 'Modern Artworks', love: 'Love Artworks' };

export function CatalogPage({ products, wishlistIds, onToggleWishlist, onSelectProduct }: { products: Product[]; wishlistIds: string[]; onToggleWishlist: (id: string) => void; onSelectProduct: (p: Product) => void }) {
  const [category, setCategory] = useState(() => FROM_QUERY[new URLSearchParams(window.location.search).get('c') ?? ''] ?? 'All');
  const [sort, setSort] = useState('featured');
  const price = (p: Product) => startingVariant(p).priceInr;
  const visible = products.filter(p => p.status === 'active' && (category === 'All' || (category === 'Best sellers' ? p.isBestSeller : p.category === category)))
    .sort((a, b) => sort === 'low' ? price(a) - price(b) : sort === 'high' ? price(b) - price(a) : Number(b.isFeatured) - Number(a.isFeatured));
  return <div className="catalog-page premium-content">
    <nav className="page-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">All canvases</span></nav>
    <header className="catalog-heading"><h1>{FILTERS.find(([key]) => key === category)![2]}</h1></header>
    {category === 'All' && <CollectionIndex products={products} />}
    <div className="catalog-toolbar">
      <div className="catalog-filters" role="group" aria-label="Filter artworks">{FILTERS.map(([key, label]) => <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>{label}</button>)}</div>
      <label>Sort by <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort artworks"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label>
    </div>
    <ArtGrid products={visible} wishlistIds={wishlistIds} onToggleWishlist={onToggleWishlist} onOpenProduct={onSelectProduct} />
    {!visible.length && <p className="empty-catalog">This collection is being updated. Please explore our other canvases.</p>}
    <nav className="theme-links" aria-label="Browse by theme">{publishedCollections(products).map(c => <a key={c.slug} href={collectionPath(c.slug)}>{c.name}</a>)}</nav>
    <p className="catalog-about">{SHOP_INTRO}</p>
  </div>;
}
