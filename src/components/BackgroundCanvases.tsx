import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../types/commerce';
import { canvas3q } from '../utils/mockups';

interface Spec { x: number; y: number; w: number; speed: number; drift: number; rot: number; op: number; blur: number; }
/** depth layers: far = small, faint, slow, blurred. near = larger, stronger, faster. x/y in vw/vh. */
const DESKTOP: Spec[] = [
  { x: 5, y: 12, w: 150, speed: 0.045, drift: 5, rot: -8, op: 0.16, blur: 2 },
  { x: 38, y: 62, w: 130, speed: 0.04, drift: 4, rot: 7, op: 0.15, blur: 2 },
  { x: 70, y: 28, w: 170, speed: 0.07, drift: 7, rot: -5, op: 0.2, blur: 1 },
  { x: 18, y: 74, w: 230, speed: 0.11, drift: 9, rot: 6, op: 0.26, blur: 0 },
  { x: 55, y: 8, w: 250, speed: 0.13, drift: 10, rot: -9, op: 0.24, blur: 0 },
  { x: 85, y: 68, w: 210, speed: 0.1, drift: 8, rot: 10, op: 0.24, blur: 0 },
  { x: 30, y: 38, w: 190, speed: 0.085, drift: 6, rot: -4, op: 0.18, blur: 1 },
];
const MOBILE: Spec[] = [
  { x: 8, y: 16, w: 96, speed: 0.06, drift: 4, rot: -8, op: 0.16, blur: 1 },
  { x: 62, y: 46, w: 120, speed: 0.1, drift: 6, rot: 7, op: 0.22, blur: 0 },
  { x: 25, y: 72, w: 108, speed: 0.08, drift: 5, rot: -6, op: 0.2, blur: 0 },
  { x: 80, y: 10, w: 90, speed: 0.05, drift: 4, rot: 9, op: 0.15, blur: 1 },
];

/** Opt-in preview switch: ?bg=1 turns it on (remembered in localStorage), ?bg=0 turns it off. Off by default for visitors. */
function bgEnabled(): boolean {
  try {
    if (localStorage.getItem('bb-fly-off') !== '1' && new URLSearchParams(window.location.search).get('fly') !== '0') return false; // the flying canvas replaces this layer
    const q = new URLSearchParams(window.location.search).get('bg');
    if (q === '1') localStorage.setItem('bb-bg', '1');
    else if (q === '0') localStorage.removeItem('bb-bg');
    return localStorage.getItem('bb-bg') === '1' && localStorage.getItem('bb-fly') !== '1';
  } catch { return false; }
}

/**
 * Site-wide background: framed canvases at different depths drift left to right as the page scrolls.
 * Fixed layer behind all content. Transform and opacity only, no scroll library, so it cannot interfere with route changes.
 * Mounted once in App (never unmounted on navigation). Off for reduced motion, paused when the tab is hidden.
 */
export function BackgroundCanvases({ products }: { products: Product[] }) {
  const root = useRef<HTMLDivElement | null>(null);
  const [enabled] = useState(bgEnabled);
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches;
  const specs = mobile ? MOBILE : DESKTOP;
  const imgs = useMemo(() => {
    const list = products.filter((p) => /^\/assets\/designs\//.test(p.imageUrl)).map((p) => canvas3q(p.imageUrl));
    return Array.from(new Set(list));
  }, [products]);
  useEffect(() => {
    const el = root.current;
    if (!el || reduce || !enabled) return;
    const nodes = Array.from(el.children) as HTMLElement[];
    let raf = 0, last = 0, t0 = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // ~30fps is plenty for a background
      last = now;
      const vw = window.innerWidth, vh = window.innerHeight, sy = window.scrollY, t = (now - t0) / 1000;
      nodes.forEach((n, i) => {
        const s = specs[i];
        const span = vw + s.w * 2;
        const travel = (s.x / 100) * vw + s.w + sy * s.speed * (vw / 400) + t * s.drift;
        const x = (((travel % span) + span) % span) - s.w;
        const y = (s.y / 100) * vh + Math.sin(t * 0.4 + i) * 10;
        const edge = Math.min(1, Math.min(x + s.w, vw - x) / (s.w * 0.9));
        n.style.opacity = String(s.op * Math.max(0, edge));
        n.style.transform = `translate3d(${x}px,${y}px,0) rotate(${s.rot + Math.sin(t * 0.3 + i) * 2}deg)`;
      });
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const vis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', vis);
    start();
    return () => { document.removeEventListener('visibilitychange', vis); stop(); };
  }, [reduce, enabled, specs, imgs.length]);
  if (!enabled || reduce || imgs.length === 0) return null;
  return (
    <div className="bg-canvases" ref={root} aria-hidden="true">
      {specs.map((s, i) => (
        <img key={i} src={imgs[(i * 3) % imgs.length]} alt="" width={s.w} decoding="async" draggable={false}
          style={{ width: s.w, filter: s.blur ? `blur(${s.blur}px)` : undefined, opacity: 0 }} />
      ))}
    </div>
  );
}
