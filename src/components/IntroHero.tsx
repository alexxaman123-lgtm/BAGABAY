import { useLayoutEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';

/** Private preview (?intro=1): a BagaBay box opens, a stretched canvas comes out, tilts, and hangs on a wall scene as the hero image. */
export function introEnabled(): boolean {
  try { return new URLSearchParams(window.location.search).get('intro') !== '0'; } catch { return true; }
}

const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home']);
const ANIM_MS = 6400;
const DESKTOP_ANIM_MS = 3600;
/** In memory only: set once the intro has started in this page load. Navigating inside the site (product, back, logo) never replays it; a reload or new tab does. */
let introPlayed = false;

/**
 * Blocks scrolling while the intro plays, using only event listeners (no overflow, position or touch-action changes on
 * html/body, so there is nothing sticky to reset on iOS). Every handler also checks a deadline and releases itself,
 * so even if every timer and animation event fails the first touch after the deadline frees the page.
 */
function lockScroll(deadlineMs: number): () => void {
  let released = false;
  const opts: AddEventListenerOptions = { passive: false, capture: true };
  const expired = () => performance.now() > deadlineMs;
  const release = () => {
    if (released) return; released = true;
    window.removeEventListener('touchmove', stop, opts);
    window.removeEventListener('wheel', stop, opts);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('pageshow', release);
    document.removeEventListener('visibilitychange', release);
  };
  function stop(e: Event) { if (expired()) { release(); return; } if (e.cancelable) e.preventDefault(); }
  function key(e: KeyboardEvent) { if (expired()) { release(); return; } if (SCROLL_KEYS.has(e.key) && !(e.target instanceof HTMLInputElement)) e.preventDefault(); }
  window.scrollTo(0, 0);
  window.addEventListener('touchmove', stop, opts);
  window.addEventListener('wheel', stop, opts);
  window.addEventListener('keydown', key, true);
  window.addEventListener('pageshow', release);
  document.addEventListener('visibilitychange', release); // leaving and coming back to the tab always frees the page
  return release;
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
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // final state, no lock
    if (introPlayed) return; // came back inside the site: show the hung canvas at once, no animation, no lock
    introPlayed = true;
    s.classList.add('pre'); // hide the hung painting until the animation starts (set before first paint)
    const desktop = window.matchMedia('(min-width: 901px)').matches;
    const duration = desktop ? DESKTOP_ANIM_MS : ANIM_MS;
    const unlock = lockScroll(performance.now() + 2500 + duration + 1200);
    let started = false;
    const timers: number[] = [];
    const start = () => {
      if (started) return; started = true;
      const a = art.current, b = box.current;
      if (a && b && !desktop) {
        const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
        // the canvas starts inside the box, standing on the box floor, and travels up to its wall spot
        a.style.setProperty('--dy', `${(br.bottom - br.height * 0.02 - ar.bottom).toFixed(1)}px`);
        a.style.setProperty('--rise', `${(ar.height * 1.08).toFixed(1)}px`);
      }
      a?.addEventListener('animationend', (ev) => {
        if (ev.animationName === 'introArt' || ev.animationName === 'desktopArt') unlock();
      });
      s.classList.remove('pre');
      s.classList.add('go');
      timers.push(window.setTimeout(unlock, duration + 900)); // failsafe: always release shortly after the animation should end
    };
    const imgs = Array.from(s.querySelectorAll('img')) as HTMLImageElement[];
    const loaded = Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise<void>((r) => { i.onload = i.onerror = () => r(); }))));
    const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready ?? Promise.resolve();
    Promise.all([loaded, fonts]).then(() => requestAnimationFrame(start)).catch(start);
    timers.push(window.setTimeout(start, 2500)); // images or fonts stuck: start anyway
    timers.push(window.setTimeout(unlock, 2500 + duration + 1500)); // hard failsafe from mount
    return () => { timers.forEach(window.clearTimeout); unlock(); s.classList.remove('pre'); };
  }, []);
  return (
    <section ref={sec} className="intro-hero" aria-label="BagaBay canvas art collection">
      <div className="intro-scene">
        <div className="intro-scene-in">
          <picture>
            <source media="(min-width:901px)" srcSet="/assets/intro/wall-centered.webp" />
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
          {p && (
            <div className="intro-desktop-pack" aria-hidden="true">
              <i className="idp-lid" />
              <i className="idp-front">BagaBay</i>
            </div>
          )}
        </div>
      </div>
      <div className="gallery-hero-copy intro-copy">
        <h1><span className="ln"><span>Sacred art.</span></span><span className="ln"><span><em>Beautiful spaces.</em></span></span></h1>
        <p className="hero-offer">Canvases <i>·</i> Paintings <i>·</i> Wall Art</p>
        <div className="hero-ctas">
          <a href="/shop" className="premium-button" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShopNow(); } }}>Shop now <ArrowRight size={17} /></a>
          <a href="#featured-artworks" className="premium-button hero-cta-secondary">Shop bestsellers</a>
        </div>
      </div>
    </section>
  );
}
