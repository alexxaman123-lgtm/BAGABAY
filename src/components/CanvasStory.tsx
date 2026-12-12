import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Product } from '../types/commerce';
import { canvas3q } from '../utils/mockups';

gsap.registerPlugin(ScrollTrigger);

const STORY_SLUG = 'pichwai-kamdhenu-cow-lotus-canvas';
const LINES = ['Start with the art.', 'Wrapped on solid pinewood.', 'Hung where it belongs.'];

/** Pinned scroll story: one canvas goes flat, then angled, then into a room. */
export function CanvasStory({ products, onShop }: { products: Product[]; onShop: () => void }) {
  const root = useRef<HTMLElement | null>(null);
  const product = products.find((p) => p.slug === STORY_SLUG) ?? products.find((p) => p.roomMockupUrl);
  useEffect(() => {
    if (!root.current || !product) return;
    const el = root.current;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const stages = el.querySelectorAll<HTMLElement>('[data-stage]');
      const lines = el.querySelectorAll<HTMLElement>('[data-line]');
      gsap.set(stages[1], { clipPath: 'inset(100% 0% 0% 0%)' });
      gsap.set(stages[2], { clipPath: 'inset(100% 0% 0% 0%)' });
      gsap.set(lines.length ? [lines[1], lines[2]] : [], { autoAlpha: 0, y: 24 });
      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut', duration: 1 },
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.5 },
      });
      // Headings hand over sequentially: one fully leaves before the next enters,
      // so two lines never sit readable on top of each other mid-scroll.
      tl.to(lines[0], { autoAlpha: 0, y: -24, duration: 0.35 }, 1)
        .fromTo(stages[1], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 1)
        .to(lines[1], { autoAlpha: 1, y: 0, duration: 0.35 }, 1.4)
        .to(lines[1], { autoAlpha: 0, y: -24, duration: 0.35 }, 2.4)
        .fromTo(stages[2], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 2.4)
        .fromTo(stages[2].querySelector('img'), { scale: 1.12 }, { scale: 1, ease: 'none' }, 2.4)
        .to(lines[2], { autoAlpha: 1, y: 0, duration: 0.35 }, 2.8)
        .to({}, { duration: 0.6 });
    });
    return () => mm.revert();
  }, [product]);
  if (!product) return null;
  return (
    <section className="canvas-story" ref={root} aria-label="From artwork to your wall">
      <div className="canvas-story-pin">
        <div className="canvas-story-copy">
          {LINES.map((t, i) => <h2 key={t} data-line className={i === 1 ? 'is-static-hide' : i === 2 ? 'is-static-hide' : ''}>{t}</h2>)}
          <a href="/shop" className="premium-button" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(); } }}>Shop canvases</a>
        </div>
        <div className="canvas-story-stage" aria-hidden="true">
          <div data-stage className="story-stage story-wall">
            <img className="sw-wall" src="/assets/intro/wall.webp" alt="" decoding="async" />
            <span className="sw-art"><img src={product.imageUrl} alt="" decoding="async" /></span>
          </div>
          <div data-stage className="story-stage story-angle"><img src={canvas3q(product.imageUrl)} alt="" decoding="async" /></div>
          <div data-stage className="story-stage story-room"><img src={product.roomMockupUrl ?? canvas3q(product.imageUrl)} alt="" decoding="async" /></div>
        </div>
      </div>
    </section>
  );
}
