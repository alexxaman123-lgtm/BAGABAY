import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Product } from '../types/commerce';
import './CanvasStory.css';

gsap.registerPlugin(ScrollTrigger);

export function CanvasStory({ products, onShop }: { products: Product[]; onShop: () => void }) {
  const root = useRef<HTMLElement | null>(null);
  const product = products.find(p => p.slug === 'pichwai-kamdhenu-cow-lotus-canvas') ?? products.find(p => p.roomMockupUrl);
  useEffect(() => {
    if (!root.current || !product) return;
    const el = root.current;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(el.querySelector('.canvas-room-scene'), { yPercent: -4, scale: 1.1 }, {
        yPercent: 4, scale: 1.02, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: .7 },
      });
      gsap.fromTo(el.querySelector('.canvas-room-copy'), { y: 30 }, {
        y: -20, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: .7 },
      });
    });
    return () => mm.revert();
  }, [product]);
  if (!product) return null;
  return <section className="canvas-room-story" ref={root} aria-label="Art in a beautiful home">
    <div className="canvas-room-window">
      <div className="canvas-room-scene">
        <img className="canvas-room-wall" src="/assets/intro/wall-centered.webp" alt="" loading="lazy" decoding="async" />
        <img className="canvas-room-art" src={product.imageUrl} alt={product.title + ' displayed above a wooden console'} loading="lazy" decoding="async" />
      </div>
    </div>
    <div className="canvas-room-copy">
      <p className="canvas-room-eyebrow">Made for your space</p>
      <h2>Art that feels<br/><em>at home.</em></h2>
      <p>A considered corner. A favourite canvas. A room that feels entirely yours.</p>
      <a href="/shop" className="premium-button" onClick={event => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          event.preventDefault(); onShop();
        }
      }}>Find your canvas</a>
    </div>
  </section>;
}
