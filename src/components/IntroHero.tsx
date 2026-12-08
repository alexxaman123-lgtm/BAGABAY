import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';

/** Private preview (?intro=1): a BagaBay box opens, a painting comes out and hangs on the wall as the hero image. */
export function introEnabled(): boolean {
  try { return new URLSearchParams(window.location.search).get('intro') === '1'; } catch { return false; }
}

export function IntroHero({ products, onShopNow, onSelectProduct }: { products: Product[]; onShopNow: () => void; onSelectProduct: (p: Product) => void }) {
  const p = products.find((x) => x.slug === 'mahadev-dhyana-stretched-canvas') ?? products.find((x) => /^\/assets\/designs\//.test(x.imageUrl));
  return (
    <section className="intro-hero" aria-label="BagaBay canvas art collection">
      <div className="intro-wall-light" aria-hidden="true" /><div className="intro-wall-rail" aria-hidden="true" /><div className="intro-floor" aria-hidden="true" />
      <div className="intro-stage" aria-hidden={p ? undefined : true}>
        {p && (
          <a href={productPath(p)} className="intro-art" aria-label={p.title} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onSelectProduct(p); } }}>
            <i className="intro-nail" />
            <img src={p.imageUrl} alt={p.title} decoding="async" fetchPriority="high" />
          </a>
        )}
        <div className="intro-box" aria-hidden="true">
          <div className="intro-box-front"><span className="intro-tape" /><b>BagaBay</b><small>Sacred art, wrapped with care</small></div>
          <div className="intro-flap" />
        </div>
      </div>
      <div className="gallery-hero-copy intro-copy">
        <h1><span className="ln"><span>Sacred art.</span></span><span className="ln"><span><em>Beautiful spaces.</em></span></span></h1>
        <p className="hero-offer">Canvases <i>·</i> Paintings <i>·</i> Wall Art</p>
        <a href="/shop" className="premium-button" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShopNow(); } }}>Shop now <ArrowRight size={17} /></a>
      </div>
    </section>
  );
}
