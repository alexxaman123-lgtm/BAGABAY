import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { canvas3q } from '../utils/mockups';
import { productPath } from '../utils/seo';
export function GalleryHero({ products, onShopNow, onSelectProduct }: { products: Product[]; onShopNow: () => void; onSelectProduct: (p: Product) => void }) {
  const slugs = ['shri-siddhivinayak-floral-canvas','mahadev-dhyana-stretched-canvas','seven-white-horses-golden-sunset-canvas','shri-krishna-makhan-lotus-canvas','madhubani-twin-peacocks-lotus-canvas','sacred-kashi-ghats-sunrise-canvas'];
  return <section className="gallery-hero" aria-label="BagaBay canvas art collection"><div className="hero-artwork-orbit" aria-label="Explore selected artworks">{slugs.map((slug,i) => { const p = products.find(p => p.slug === slug); return p ? <a key={p.id} href={productPath(p)} className={'hero-artwork hero-artwork-' + (i+1)} onClick={e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onSelectProduct(p); } }}><img src={canvas3q(p.imageUrl)} alt={p.title} loading={i < 2 ? 'eager' : 'lazy'} decoding="async"/></a> : null; })}</div><div className="gallery-hero-copy"><h1><span className="ln"><span>Sacred art.</span></span><span className="ln"><span><em>Beautiful spaces.</em></span></span></h1><p className="hero-offer">Canvases <i>·</i> Paintings <i>·</i> Wall Art</p><a href="/shop" className="premium-button" onClick={e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShopNow(); } }}>Shop now <ArrowRight size={17}/></a></div></section>;
}
