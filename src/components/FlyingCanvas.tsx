import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../types/commerce';
import { canvas3q } from '../utils/mockups';

/** Opt-in preview switch: ?fly=1 on, ?fly=0 off (remembered in localStorage). Off by default for visitors. */
function flyEnabled(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('fly');
    if (q === '1') localStorage.setItem('bb-fly', '1');
    else if (q === '0') localStorage.removeItem('bb-fly');
    return localStorage.getItem('bb-fly') === '1';
  } catch { return false; }
}

const STEP = 650;   // px of scroll between artwork changes
const PERIOD = 1500; // px of scroll for one swing away from the right edge and back

/**
 * One canvas hovers at the upper right and follows the page. As you scroll it swings toward the middle and back,
 * leans, and every STEP px (and on each page change) its artwork swaps with a blur transition.
 * Single fixed element, transform and opacity driven from one rAF loop, no scroll library, mounted once in App.
 */
export function FlyingCanvas({ products }: { products: Product[] }) {
  const [enabled] = useState(flyEnabled);
  const wrap = useRef<HTMLDivElement | null>(null);
  const a = useRef<HTMLImageElement | null>(null);
  const b = useRef<HTMLImageElement | null>(null);
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const imgs = useMemo(() => {
    const list = products.filter((p) => /^\/assets\/designs\//.test(p.imageUrl)).map((p) => canvas3q(p.imageUrl));
    return Array.from(new Set(list));
  }, [products]);
  useEffect(() => {
    const w = wrap.current, A = a.current, B = b.current;
    if (!enabled || reduce || !w || !A || !B || imgs.length === 0) return;
    let front = A, back = B, cur = -1, salt = 0, path = window.location.pathname, x = 0, rot = 0, raf = 0, last = 0;
    const t0 = performance.now();
    const show = (i: number) => {
      const src = imgs[i % imgs.length];
      if (cur === -1) { front.src = src; front.style.opacity = '1'; cur = i; return; }
      back.src = src;
      const go = () => {
        back.style.transition = front.style.transition = 'opacity .7s ease, filter .7s ease';
        back.style.filter = 'blur(0px)'; back.style.opacity = '1';
        front.style.filter = 'blur(14px)'; front.style.opacity = '0';
        [front, back] = [back, front];
        back.style.filter = 'blur(14px)';
      };
      back.style.transition = 'none'; back.style.filter = 'blur(14px)'; back.style.opacity = '0';
      if (back.complete && back.naturalWidth) requestAnimationFrame(go); else back.onload = () => requestAnimationFrame(go);
      cur = i;
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 16) return; last = now;
      const vw = window.innerWidth, sy = window.scrollY, t = (now - t0) / 1000;
      if (window.location.pathname !== path) { path = window.location.pathname; salt += 1; }
      const idx = Math.floor(sy / STEP) + salt * 3;
      if (idx !== cur) show(idx);
      const p = (sy % (PERIOD * 2)) / PERIOD; // 0..2
      const swing = 0.5 - 0.5 * Math.cos(Math.PI * p); // 0 at right edge, 1 away
      const amp = Math.min(vw * 0.52, 360);
      const tx = -amp * swing;
      const ty = Math.sin(t * 0.9) * 6 + sy * 0.012 % 60 * 0;
      const tr = (Math.sin(Math.PI * p) * 10) + Math.sin(t * 0.7) * 2.5;
      x += (tx - x) * 0.14; rot += (tr - rot) * 0.14; // easing smooths touch scrolling
      w.style.transform = `translate3d(${x.toFixed(1)}px,${ty.toFixed(1)}px,0) rotate(${(12 + rot).toFixed(2)}deg)`;
      w.style.opacity = String(Math.min(1, (now - t0) / 900));
    };
    const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', vis);
    show(0); raf = requestAnimationFrame(frame);
    return () => { document.removeEventListener('visibilitychange', vis); cancelAnimationFrame(raf); };
  }, [enabled, reduce, imgs]);
  if (!enabled || reduce || imgs.length === 0) return null;
  return (
    <div className="fly-canvas" ref={wrap} aria-hidden="true">
      <img ref={a} alt="" decoding="async" draggable={false} />
      <img ref={b} alt="" decoding="async" draggable={false} style={{ opacity: 0 }} />
    </div>
  );
}
