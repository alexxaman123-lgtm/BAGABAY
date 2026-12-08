import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../types/commerce';
import { canvas3q } from '../utils/mockups';

/** Opt-in preview switch: ?fly=1 on, ?fly=0 off (remembered in localStorage). Off by default for visitors. */
function flyEnabled(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('fly');
    if (q === '1') { localStorage.setItem('bb-fly', '1'); localStorage.removeItem('bb-bg'); } // fly replaces the bg layer
    else if (q === '0') localStorage.removeItem('bb-fly');
    const on = localStorage.getItem('bb-fly') === '1';
    document.documentElement.classList.toggle('fly-on', on);
    return on;
  } catch { return false; }
}


/**
 * One canvas goes back and forth across the top of the page (left to right, then back), spinning, driven by scroll
 * plus a slow drift of its own. Its artwork swaps with a blur transition at each turn-around and on each page change.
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
    let front = A, back = B, cur = -1, salt = 0, path = window.location.pathname, x = 6, rot = 0, raf = 0, last = 0;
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
      const size = w.offsetWidth, vh = window.innerHeight;
      const span = 900; // px of travel per side
      const travel = sy * 0.4 + t * 26 + salt * span;
      const k = Math.floor(travel / span), f = (travel / span) - k; // k = which trip, f = progress 0..1
      if (k !== cur) show(k); // artwork swaps at every change of side
      const peek = size * 0.34; // only this much of the canvas is on screen: it lives in the side gutter
      const right = k % 2 === 0; // trips alternate right edge, left edge: back and forth along the edges
      const tx = right ? vw - peek : -size + peek;
      const ty = 110 + (0.5 - 0.5 * Math.cos(Math.PI * f)) * Math.max(0, vh - size - 230) + Math.sin(t * 0.9) * 5;
      const tr = travel * 0.55 + t * 18; // keeps rotating
      x = tx; rot = tr;
      const fade = Math.min(1, f * 6, (1 - f) * 6);
      w.style.transform = `translate3d(${x.toFixed(1)}px,${ty.toFixed(1)}px,0) rotate(${rot.toFixed(1)}deg)`;
      w.style.opacity = String(Math.min(1, (now - t0) / 900) * fade);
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
