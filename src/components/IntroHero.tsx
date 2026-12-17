import { useLayoutEffect, useRef, useState } from 'react';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';
import { filmWanted, OpeningFilm } from './OpeningFilm';

export function introEnabled(): boolean {
  try { return new URLSearchParams(window.location.search).get('intro') !== '0'; } catch { return true; }
}

/** In memory only: the film belongs to the first page a visitor lands on, never to a return from inside the site. */
let landed = false;
const landing = () => {
  const entry = performance.getEntriesByType('navigation')[0]?.name, first = !landed && (!entry || new URL(entry).pathname === '/');
  landed = true;
  return first;
};

/** The canvas on its wall, with the headline. New visitors see it arrive: see OpeningFilm. */
export function IntroHero({ products, onShopNow, onSelectProduct }: { products: Product[]; onShopNow: () => void; onSelectProduct: (p: Product) => void }) {
  const p = products.find((x) => x.slug === 'mahadev-dhyana-stretched-canvas') ?? products.find((x) => /^\/assets\/designs\//.test(x.imageUrl));
  const sec = useRef<HTMLElement | null>(null);
  const [film, setFilm] = useState(() => landing() && Boolean(p) && filmWanted());
  useLayoutEffect(() => {
    // Hold the copy and painting until the wall picture is ready, so no text shows on a blank background.
    const s0 = sec.current;
    if (!s0) return;
    const w = s0.querySelector('img.intro-wall') as HTMLImageElement | null;
    const ok = () => {
      s0.classList.add('wall-ok');
      if (!document.documentElement.hasAttribute('data-film')) requestAnimationFrame(() => requestAnimationFrame(() => (window as unknown as { __bbCoverOff?: () => void }).__bbCoverOff?.()));
    };
    if (!w || (w.complete && w.naturalWidth)) ok(); else { w.addEventListener('load', ok); w.addEventListener('error', ok); }
    const t = window.setTimeout(ok, 3000);
    return () => { window.clearTimeout(t); w?.removeEventListener('load', ok); w?.removeEventListener('error', ok); };
  }, []);
  return (
    <section ref={sec} className="intro-hero" aria-label="BAGABAY canvas art collection">
      <div className="intro-scene">
        <div className="intro-scene-in">
          <picture>
            <source media="(min-width:701px)" srcSet="/assets/intro/wall-centered.webp" />
            <img className="intro-wall" src="/assets/intro/wall.webp" alt="" aria-hidden="true" decoding="async" fetchPriority="high" />
          </picture>
          <i className="intro-nail" aria-hidden="true" />
          {p && (
            <a href={productPath(p)} className="intro-art" style={{ ['--art' as string]: `url(${p.imageUrl})` }} aria-label={p.title} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onSelectProduct(p); } }}>
              <i className="ia-rest" />
              <i className="ia-edge ia-l" /><i className="ia-edge ia-r" /><i className="ia-edge ia-t" /><i className="ia-edge ia-b" />
              <span className="ia-face"><img src={p.imageUrl} alt={p.title} decoding="async" fetchPriority="high" /></span>
            </a>
          )}
        </div>
      </div>
      <div className="gallery-hero-copy intro-copy">
        <h1><span className="ln"><span>Sacred art.</span></span><span className="ln"><span><em>Beautiful spaces.</em></span></span></h1>
        <p className="hero-offer">Vastu-inspired canvas art, ready to hang on your wall.</p>
        <div className="hero-ctas">
          <a href="#bestsellers" className="premium-button">Shop bestsellers</a>
          <a href="/shop" className="premium-button hero-cta-secondary" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShopNow(); } }}>View all art</a>
        </div>
      </div>
      {film && p && <OpeningFilm imageUrl={p.imageUrl} hero={() => sec.current} onDone={() => setFilm(false)} />}
    </section>
  );
}
