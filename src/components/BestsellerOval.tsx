import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { dragDistance, glide, ovalGeometry, ovalPose, settleTarget, wrapIndex, wrapOffset } from './bestsellerMotion';

interface BestsellerOvalProps {
  products: Product[];
  selectedIndex: number;
  /** Automatic browsing is allowed until the visitor takes over. */
  auto: boolean;
  onSelect: (index: number) => void;
  onTakeOver: () => void;
  onOpenProduct: (product: Product) => void;
}

type Gesture = { id: number; x: number; y: number; lastX: number; lastTime: number; velocity: number; dragged: boolean };

const DWELL_MS = 3400;
const faceRatio: Record<string, number> = { portrait: 0.715, landscape: 1.5, square: 1 };
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function BestsellerOval({ products, selectedIndex, auto, onSelect, onTakeOver, onOpenProduct }: BestsellerOvalProps) {
  const count = products.length;
  const stage = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const geometry = useRef(ovalGeometry(1280));
  const motion = useRef({ position: selectedIndex, target: selectedIndex, frame: 0, last: 0, hovered: false });
  const gesture = useRef<Gesture | null>(null);
  const suppressClickUntil = useRef(0);
  const live = useRef({ auto, onSelect, selectedIndex });
  live.current = { auto, onSelect, selectedIndex };

  const paint = useCallback(() => {
    items.current.forEach((item, index) => {
      if (!item) return;
      const pose = ovalPose(wrapOffset(index, motion.current.position, count), geometry.current);
      const [x, y, z] = pose.translate;
      item.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateY(${pose.yaw.toFixed(2)}deg)`;
      item.style.zIndex = String(Math.round(pose.scale * 100));
      item.toggleAttribute('data-behind', !pose.visible);
    });
  }, [count]);

  const tick = useCallback((now: number) => {
    const m = motion.current;
    const seconds = m.last ? Math.min((now - m.last) / 1000, 0.05) : 0.016;
    m.last = now;
    m.position = glide(m.position, m.target, seconds, live.current.auto ? 3.1 : 7);
    paint();
    if (m.position === m.target) {
      m.frame = 0; m.last = 0;
      m.position = m.target = wrapIndex(m.target, count); // keep the numbers small after many turns
    } else m.frame = requestAnimationFrame(tick);
  }, [count, paint]);

  const travel = useCallback((target: number) => {
    const m = motion.current;
    m.target = target;
    if (reducedMotion()) { m.position = target; paint(); }
    else if (!m.frame) { m.last = 0; m.frame = requestAnimationFrame(tick); }
    const index = wrapIndex(target, count);
    if (index !== live.current.selectedIndex) live.current.onSelect(index);
  }, [count, paint, tick]);

  const stop = () => { cancelAnimationFrame(motion.current.frame); motion.current.frame = 0; motion.current.last = 0; };

  useLayoutEffect(() => {
    const viewport = stage.current;
    if (!viewport) return;
    const measure = () => {
      const unit = viewport.querySelector<HTMLElement>('.oval-unit')?.offsetWidth;
      geometry.current = ovalGeometry(viewport.clientWidth, unit);
      viewport.style.perspective = `${geometry.current.perspective}px`;
      viewport.style.perspectiveOrigin = `50% calc(50% + var(--drop) - ${geometry.current.camera}px)`;
      paint();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => { observer.disconnect(); stop(); };
  }, [paint]);

  // One canvas at a time, right to left, with a pause on each. Never moves once the visitor has taken over.
  useEffect(() => {
    const viewport = stage.current;
    if (!viewport || !auto || count < 2) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.6 });
    observer.observe(viewport);
    const timer = window.setInterval(() => {
      const m = motion.current;
      if (visible && !document.hidden && !reducedMotion() && !m.hovered && !gesture.current) travel(Math.round(m.target) + 1);
    }, DWELL_MS);
    return () => { window.clearInterval(timer); observer.disconnect(); };
  }, [auto, count, travel]);

  const turn = (direction: number) => { onTakeOver(); travel(Math.round(motion.current.target) + direction); };
  const bringForward = (index: number) => {
    onTakeOver();
    const m = motion.current;
    const from = Math.round(m.target);
    travel(from + Math.round(wrapOffset(index, from, count)));
  };

  const finish = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    stage.current?.removeAttribute('data-dragging');
    if (!current.dragged) return;
    suppressClickUntil.current = performance.now() + 350;
    const resting = performance.now() - current.lastTime > 90;
    travel(settleTarget(motion.current.position, resting ? 0 : current.velocity));
  };

  if (!count) return null;
  return <div className="oval" role="group" aria-roledescription="carousel" aria-label="Bestselling canvases">
    <div className="oval-stage" ref={stage}
      onMouseEnter={() => { motion.current.hovered = true; }}
      onMouseLeave={() => { motion.current.hovered = false; }}
      onDragStart={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        turn(event.key === 'ArrowRight' ? 1 : -1);
        items.current[wrapIndex(motion.current.target, count)]?.focus({ preventScroll: true });
      }}
      onPointerDown={event => {
        if (count < 2 || !event.isPrimary || event.button !== 0) return;
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastTime: performance.now(), velocity: 0, dragged: false };
      }}
      onPointerMove={event => {
        const current = gesture.current;
        if (!current || current.id !== event.pointerId) return;
        const dx = event.clientX - current.x, dy = event.clientY - current.y;
        if (!current.dragged) {
          if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { gesture.current = null; return; } // a page scroll
          if (Math.abs(dx) < 7) return;
          current.dragged = true;
          onTakeOver();
          stop();
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.setAttribute('data-dragging', 'true');
        }
        const now = performance.now();
        const moved = dragDistance(event.clientX - current.lastX, event.currentTarget.clientWidth);
        current.velocity = current.velocity * 0.4 + moved / Math.max((now - current.lastTime) / 1000, 0.008) * 0.6;
        current.lastX = event.clientX; current.lastTime = now;
        motion.current.position += moved;
        motion.current.target = Math.round(motion.current.position);
        paint();
        const index = wrapIndex(motion.current.target, count);
        if (index !== live.current.selectedIndex) onSelect(index);
      }}
      onPointerUp={finish} onPointerCancel={finish}
      // On touch the pressed canvas first loses its implicit capture to the stage; only the stage losing it ends a drag.
      onLostPointerCapture={event => { if (event.target === event.currentTarget) finish(event); }}
      onPointerLeave={() => { if (gesture.current && !gesture.current.dragged) gesture.current = null; }}
      onClickCapture={event => {
        if (performance.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
      }}>
      <i className="oval-unit" aria-hidden="true" />
      {products.map((product, index) => {
        const selected = index === selectedIndex;
        return <button key={product.id} type="button" className="oval-item" ref={element => { items.current[index] = element; }}
          aria-pressed={selected} tabIndex={selected ? 0 : -1}
          aria-label={selected ? `${product.title}, selected. Open details` : `Select ${product.title}`}
          onClick={() => selected ? onOpenProduct(product) : bringForward(index)}>
          <span className="oval-canvas" style={{
            '--ratio': faceRatio[product.canvasFamily ?? 'portrait'] ?? 0.715,
            '--art': `url("${product.imageUrl.replace(/["\\\n\r]/g, encodeURIComponent)}")`,
          } as CSSProperties}>
            <i className="oval-shadow" aria-hidden="true" />
            <img src={product.imageUrl} alt="" decoding="async" draggable={false}
              onLoad={event => {
                const image = event.currentTarget;
                if (image.naturalHeight) image.parentElement?.style.setProperty('--ratio', String(image.naturalWidth / image.naturalHeight));
              }} />
            {(['left', 'right', 'top', 'bottom'] as const).map(side => <i key={side} className={`oval-edge oval-${side}`} aria-hidden="true" />)}
          </span>
        </button>;
      })}
    </div>
    {count > 1 && <div className="oval-controls">
      <button type="button" aria-label="Previous canvas" onClick={() => turn(-1)}><ArrowLeft size={18} /></button>
      <span aria-hidden="true">{selectedIndex + 1} / {count}</span>
      <button type="button" aria-label="Next canvas" onClick={() => turn(1)}><ArrowRight size={18} /></button>
    </div>}
  </div>;
}
