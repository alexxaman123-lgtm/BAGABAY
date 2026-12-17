import { useLayoutEffect, useRef, useState } from 'react';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';
import { filmWanted, OpeningFilm } from './OpeningFilm';
import { useSite } from '../data/siteClient';

export function introEnabled(): boolean {
  try { return new URLSearchParams(window.location.search).get('intro') !== '0'; } catch { return true; }
}


/** The canvas on its wall, with the headline. New visitors see it arrive: see OpeningFilm. */
export function IntroHero({ products, onShopNow, onSelectProduct }: { products: Product[]; onShopNow: () => void; onSelectProduct: (p: Product) => void }) {
  const p = products.find((x) => x.slug === 'mahadev-dhyana-stretched-canvas') ?? products.find((x) => /^\/assets\/designs\//.test(x.imageUrl));
  const sec = useRef<HTMLElement | null>(null);
  // Every time the home page is entered. Closing a product keeps this hero mounted underneath, so that never replays it.
  const [film, setFilm] = useState(() => Boolean(p) && filmWanted());
  const { hero } = useSite();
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
        <h1><span className="ln"><span>{hero.line1}</span></span>{hero.line2 && <span className="ln"><span><em>{hero.line2}</em></span></span>}</h1>
        {hero.subline && <p className="hero-offer">{hero.subline}</p>}
        <div className="hero-ctas">
          <a href="#bestsellers" className="premium-button">{hero.primaryCta}</a>
          <a href="/shop" className="premium-button hero-cta-secondary" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShopNow(); } }}>{hero.secondaryCta}</a>
        </div>
      </div>
      {film && p && <OpeningFilm imageUrl={p.imageUrl} hero={() => sec.current} onDone={() => setFilm(false)} />}
    </section>
  );
}
