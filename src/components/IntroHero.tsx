import { useLayoutEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';

/** Private preview (?intro=1): a BagaBay box opens, a painting comes out and hangs on a wall scene as the hero image. */
export function introEnabled(): boolean {
  try { return new URLSearchParams(window.location.search).get('intro') === '1'; } catch { return false; }
}

export function IntroHero({ products, onShopNow, onSelectProduct }: { products: Product[]; onShopNow: () => void; onSelectProduct: (p: Product) => void }) {
  const p = products.find((x) => x.slug === 'mahadev-dhyana-stretched-canvas') ?? products.find((x) => /^\/assets\/designs\//.test(x.imageUrl));
  const sec = useRef<HTMLElement | null>(null);
  const art = useRef<HTMLAnchorElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const s = sec.current;
    if (!s) return;
    let done = false, timer = 0;
    const start = () => {
      if (done) return; done = true;
      const a = art.current, b = box.current;
      if (a && b) {
        const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
        // the painting starts inside the box, standing on the box floor, then travels up to its wall spot
        a.style.setProperty('--dy', `${(br.bottom - br.height * 0.02 - ar.bottom).toFixed(1)}px`);
      }
      s.classList.add('go');
    };
    const imgs = Array.from(s.querySelectorAll('img')) as HTMLImageElement[];
    const loaded = Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise<void>((r) => { i.onload = i.onerror = () => r(); }))));
    const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready ?? Promise.resolve();
    Promise.all([loaded, fonts]).then(() => requestAnimationFrame(start));
    timer = window.setTimeout(start, 2500);
    return () => window.clearTimeout(timer);
  }, [p?.id]);
  return (
    <section ref={sec} className="intro-hero" aria-label="BagaBay canvas art collection">
      <img className="intro-wall" src="/assets/intro/wall.webp" alt="" aria-hidden="true" decoding="async" fetchPriority="high" />
      <div className="intro-stage">
        {p && (
          <a ref={art} href={productPath(p)} className="intro-art" aria-label={p.title} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onSelectProduct(p); } }}>
            <i className="intro-nail" />
            <img src={p.imageUrl} alt={p.title} decoding="async" fetchPriority="high" />
          </a>
        )}
      </div>
      <div className="intro-boxwrap" aria-hidden="true">
        <div ref={box} className="intro-boxbox">
          <i className="intro-boxshadow" />
          <img className="ib ib-back" src="/assets/intro/box-open-back.webp" alt="" decoding="async" />
          <img className="ib ib-front" src="/assets/intro/box-open-front.webp" alt="" decoding="async" />
          <img className="ib ib-shut" src="/assets/intro/box-shut.webp" alt="" decoding="async" />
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
