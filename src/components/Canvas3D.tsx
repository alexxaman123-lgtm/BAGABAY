import { useEffect, useRef } from 'react';
import type { Product } from '../types/commerce';

const SLUG = 'mahadev-dhyana-stretched-canvas';

/**
 * A real 3D stretched canvas built from CSS 3D transforms (no WebGL, no extra library).
 * Auto-rotates gently, drag or swipe to spin, pauses off-screen, static when motion is reduced.
 */
export function Canvas3D({ products, onShop }: { products: Product[]; onShop: () => void }) {
  const product = products.find((p) => p.slug === SLUG) ?? products[0];
  const wrap = useRef<HTMLDivElement | null>(null);
  const obj = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const w = wrap.current, o = obj.current;
    if (!w || !o) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ry = -28, rx = -6, vel = reduce ? 0 : 0.18, drag = false, lastX = 0, lastY = 0, visible = false, raf = 0;
    const paint = () => { o.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; };
    const tick = () => {
      if (!drag) { ry += vel; vel += ((reduce ? 0 : 0.18) - vel) * 0.02; rx += (-6 - rx) * 0.03; }
      paint();
      raf = visible && !reduce ? requestAnimationFrame(tick) : 0;
    };
    const start = () => { if (!raf && visible && !reduce) raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0.15 });
    io.observe(w);
    const down = (e: PointerEvent) => { drag = true; lastX = e.clientX; lastY = e.clientY; w.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      ry += dx * 0.5; vel = dx * 0.5; rx = Math.max(-25, Math.min(25, rx - dy * 0.3)); paint();
    };
    const up = () => { drag = false; start(); };
    w.addEventListener('pointerdown', down); w.addEventListener('pointermove', move);
    w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
    paint();
    return () => { io.disconnect(); cancelAnimationFrame(raf); w.removeEventListener('pointerdown', down); w.removeEventListener('pointermove', move); w.removeEventListener('pointerup', up); w.removeEventListener('pointercancel', up); };
  }, []);
  if (!product) return null;
  return (
    <section className="canvas3d" aria-label="Rotating 3D canvas">
      <div className="canvas3d-copy">
        <p className="eyebrow">Stretched canvas</p>
        <h2>Turn it around.</h2>
        <p>Gallery-wrapped on solid pinewood. Drag to see the depth.</p>
        <a href="/shop" className="premium-button" onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onShop(); } }}>Shop canvases</a>
      </div>
      <div className="canvas3d-stage" ref={wrap}>
        <div className="canvas3d-shadow" />
        <div className="canvas3d-obj" ref={obj}>
          <div className="c3-face c3-front"><img src={product.imageUrl} alt="Stretched canvas artwork" loading="lazy" decoding="async" draggable={false} /></div>
          <div className="c3-face c3-back" />
          <div className="c3-face c3-left"><img src={product.imageUrl} alt="" draggable={false} /></div>
          <div className="c3-face c3-right"><img src={product.imageUrl} alt="" draggable={false} /></div>
          <div className="c3-face c3-top"><img src={product.imageUrl} alt="" draggable={false} /></div>
          <div className="c3-face c3-bottom"><img src={product.imageUrl} alt="" draggable={false} /></div>
        </div>
      </div>
    </section>
  );
}
