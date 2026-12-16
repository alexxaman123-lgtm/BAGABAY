import { useLayoutEffect, useRef } from 'react';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';

/** A BAGABAY box opens, a stretched canvas comes out, tilts, and hangs on a wall scene as the hero image. */
export function introEnabled(): boolean {
  try { return new URLSearchParams(window.location.search).get('intro') !== '0'; } catch { return true; }
}

const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home']);
/** In memory only: set once the intro has started in this page load. Navigating inside the site (product, back, logo) never replays it; a reload or new tab does. */
let introPlayed = false;

/**
 * The reveal never holds the page: the first scroll gesture or scroll key jumps to the finished wall and scrolls as normal.
 * Returns a function that stops listening.
 */
function onScrollIntent(skip: () => void): () => void {
  const key = (e: KeyboardEvent) => { if (SCROLL_KEYS.has(e.key) && !(e.target instanceof HTMLInputElement)) skip(); };
  window.addEventListener('touchmove', skip, { passive: true });
  window.addEventListener('wheel', skip, { passive: true });
  window.addEventListener('keydown', key);
  return () => {
    window.removeEventListener('touchmove', skip);
    window.removeEventListener('wheel', skip);
    window.removeEventListener('keydown', key);
  };
}

export function IntroHero({ products, onShopNow, onSelectProduct }: { products: Product[]; onShopNow: () => void; onSelectProduct: (p: Product) => void }) {
  const p = products.find((x) => x.slug === 'mahadev-dhyana-stretched-canvas') ?? products.find((x) => /^\/assets\/designs\//.test(x.imageUrl));
  const sec = useRef<HTMLElement | null>(null);
  const art = useRef<HTMLAnchorElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    // hold the copy and painting until the wall picture is ready, so no text shows on a blank background
    const s0 = sec.current;
    if (!s0) return;
    const w = s0.querySelector('img.intro-wall') as HTMLImageElement | null;
    const ok = () => { s0.classList.add('wall-ok'); requestAnimationFrame(() => requestAnimationFrame(() => (window as unknown as { __bbCoverOff?: () => void }).__bbCoverOff?.())); };
    if (!w || (w.complete && w.naturalWidth)) ok(); else { w.addEventListener('load', ok); w.addEventListener('error', ok); }
    const t = window.setTimeout(ok, 3000);
    return () => { window.clearTimeout(t); w?.removeEventListener('load', ok); w?.removeEventListener('error', ok); };
  }, []);
  useLayoutEffect(() => {
    const s = sec.current;
    if (!s) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // final state
    if (introPlayed) return; // came back inside the site: show the hung canvas at once
    introPlayed = true;
    s.classList.add('pre'); // hide the hung painting until the animation starts (set before first paint)
    window.scrollTo(0, 0);
    let started = false;
    const timers: number[] = [];
    const stopListening = onScrollIntent(() => {
      stopListening();
      started = true; // if the pictures are still loading, go straight to the hung canvas
      s.classList.remove('pre', 'go'); // without either class the hero rests on the hung canvas and headline
    });
    const start = () => {
      if (started) return; started = true;
      const a = art.current, b = box.current;
      if (a && b) {
        const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
        // The canvas starts inside the box, standing on the box floor, then lifts clear and travels to its wall spot.
        // It is scaled about its centre, so the smaller in-box canvas needs half the height difference added back.
        const scale = parseFloat(getComputedStyle(s).getPropertyValue('--box-scale')) || 1;
        a.style.setProperty('--dy', `${(br.bottom - br.height * 0.02 - ar.bottom + ar.height * (1 - scale) / 2).toFixed(1)}px`);
        a.style.setProperty('--rise', `${(ar.height * scale * 1.08).toFixed(1)}px`);
      }
      a?.addEventListener('animationend', (ev) => {
        if (ev.animationName !== 'introArt') return;
        stopListening();
        s.classList.remove('go'); // resting styles match the last frame, and a resize or rotation can no longer replay it
      });
      s.classList.remove('pre');
      s.classList.add('go');
    };
    const imgs = Array.from(s.querySelectorAll('img')) as HTMLImageElement[];
    const loaded = Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise<void>((r) => { i.onload = i.onerror = () => r(); }))));
    const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready ?? Promise.resolve();
    Promise.all([loaded, fonts]).then(() => requestAnimationFrame(start)).catch(start);
    timers.push(window.setTimeout(start, 2500)); // images or fonts stuck: start anyway
    return () => { timers.forEach(window.clearTimeout); stopListening(); s.classList.remove('pre'); };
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
            <a ref={art} href={productPath(p)} className="intro-art" style={{ ['--art' as string]: `url(${p.imageUrl})` }} aria-label={p.title} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onSelectProduct(p); } }}>
              <i className="ia-rest" />
              <i className="ia-edge ia-l" /><i className="ia-edge ia-r" /><i className="ia-edge ia-t" /><i className="ia-edge ia-b" />
              <span className="ia-face"><img src={p.imageUrl} alt={p.title} decoding="async" fetchPriority="high" /></span>
            </a>
          )}
          <div ref={box} className="intro-boxbox" aria-hidden="true">
            <i className="intro-boxshadow" />
            <img className="ib ib-back" src="/assets/intro/box-open-back.webp" alt="" decoding="async" />
            <img className="ib ib-front" src="/assets/intro/box-open-front.webp" alt="" decoding="async" />
            <img className="ib ib-shut" src="/assets/intro/box-shut.webp" alt="" decoding="async" />
          </div>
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
    </section>
  );
}
