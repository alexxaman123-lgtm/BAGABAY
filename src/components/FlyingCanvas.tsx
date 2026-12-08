import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../types/commerce';
import { canvas3q } from '../utils/mockups';

/** Only non-deity artwork flies (no gods, saints or sacred figures). */
const NON_DEITY = /(dual-reflections|madhubani-twin-peacocks|royal-folk-red-elephant|sacred-kashi-ghats|sacred-lotus-river-yantra|seven-galloping-horses|seven-horses-ocean|seven-white-horses)/;

/** On for everyone. ?fly=0 turns it off in that browser (remembered), ?fly=1 turns it back on. */
function flyEnabled(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('fly');
    if (q === '0') localStorage.setItem('bb-fly-off', '1'); // opt-out, remembered
    else if (q === '1') { localStorage.removeItem('bb-fly-off'); localStorage.removeItem('bb-bg'); }
    const on = localStorage.getItem('bb-fly-off') !== '1';
    document.documentElement.classList.toggle('fly-on', on);
    return on;
  } catch { return true; }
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
    const list = products.filter((p) => /^\/assets\/designs\//.test(p.imageUrl) && NON_DEITY.test(p.imageUrl)).map((p) => canvas3q(p.imageUrl));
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
      const size = w.offsetWidth;
      const room = Math.max(0, vw - size - 12);
      const span = Math.max(500, vw * 1.2); // px of travel for one trip across the screen
      // One canvas goes back and forth: left to right, then right to left. Scroll drives it, a slow drift keeps it alive.
      const travel = sy * 0.4 + t * 26 + salt * span;
      const u = (travel / span) % 2; // 0..2, triangle wave: out and back
      const pos = 0.5 - 0.5 * Math.cos(Math.PI * u); // eased 0..1..0
      const idx = Math.floor(travel / span); // swap artwork at each turn-around
      if (idx !== cur) show(idx);
      const tx = 6 + pos * room;
      const ty = Math.sin(travel / 170) * 22 + Math.sin(t * 0.9) * 5;
      const tr = travel * 0.55 + t * 18; // keeps rotating
      x += (tx - x) * 0.25; rot = tr;
      w.style.transform = `translate3d(${x.toFixed(1)}px,${ty.toFixed(1)}px,0) rotate(${rot.toFixed(1)}deg)`;
      const onHome = window.location.pathname === '/'; // never on shop, product or info pages, where it would cross text
      const fade = onHome ? Math.max(0, 1 - sy / (window.innerHeight * 0.75)) : 0; // hero only: gone once scrolled past the first screen, never crosses section titles
      w.style.opacity = String(Math.min(1, (now - t0) / 900) * fade * 0.9);
      w.style.visibility = fade <= 0 ? 'hidden' : 'visible';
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
