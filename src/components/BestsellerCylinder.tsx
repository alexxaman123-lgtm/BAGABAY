import { useEffect, useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { productPath } from '../utils/seo';
import { advanceCylinder, dragDegrees, normalizeAngle, drumGeometry } from './bestsellerMotion';
import './BestsellerCylinder.css';

interface BestsellerCylinderProps {
  id: string;
  title: string;
  allLabel: string;
  products: Product[];
  onOpenProduct: (product: Product) => void;
  onViewAll: () => void;
  /** Holds still while a product is open in front of it, so its canvas has the same place to return to. */
  paused?: boolean;
}

/** Where the drum was left, for a visitor who comes back to it. */
let restingAngle = 12;

type Gesture = { id: number; x: number; y: number; lastX: number; lastTime: number; dragged: boolean; target: HTMLElement };

export function BestsellerCylinder({ id, title, allLabel, products, onOpenProduct, onViewAll, paused = false }: BestsellerCylinderProps) {
  const featured = products.slice(0, 6);
  const stage = useRef<HTMLDivElement>(null);
  const rotor = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClickUntil = useRef(0);
  const motion = useRef({ angle: restingAngle, velocity: 0, resumeAt: 0, focused: false, hovered: false, paused });
  const wake = useRef<() => void>(() => {});
  const count = featured.length;
  const loop = count > 1 ? [...featured, ...featured] : featured;
  const slots = loop.length;

  /** Pointer events arrive unevenly, sometimes twice in one frame and sometimes not at all, so a drag is drawn once per frame. */
  const pending = useRef(0);
  const paintSoon = () => { if (!pending.current) pending.current = requestAnimationFrame(() => { pending.current = 0; paint(); }); };
  useEffect(() => () => cancelAnimationFrame(pending.current), []);
  const paint = () => {
    if (!rotor.current) return;
    restingAngle = motion.current.angle;
    rotor.current.style.transform = `rotateY(${motion.current.angle}deg)`;
    Array.from(rotor.current.children).forEach((element, index) => {
      const angle = normalizeAngle(motion.current.angle + index * 360 / slots);
      element.toggleAttribute('data-returning', count > 1 && angle > 90 && angle < 270);
    });
  };

  useLayoutEffect(() => {
    const viewport = stage.current;
    if (!viewport) return;
    const measure = () => {
      const { radius, rise, perspective, tilt } = drumGeometry(viewport.clientWidth);
      viewport.style.setProperty('--bb-radius', `${radius}px`);
      viewport.style.setProperty('--bb-rise', `${rise}px`);
      viewport.style.setProperty('--bb-camera', `${perspective}px`);
      viewport.style.setProperty('--bb-tilt', `${-tilt}deg`);
      paint();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [slots]);

  useEffect(() => {
    const viewport = stage.current;
    if (!viewport || count < 2) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previous = 0;
    let visible = false;
    const canAnimate = () => visible && !document.hidden && !preference.matches && !motion.current.paused && !motion.current.hovered && !motion.current.focused && !gesture.current;
    const tick = (now: number) => {
      frame = 0;
      if (!canAnimate()) { previous = 0; return; }
      const elapsed = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
      previous = now;
      const next = advanceCylinder(motion.current.angle, motion.current.velocity, elapsed, now >= motion.current.resumeAt);
      motion.current.angle = next.angle;
      motion.current.velocity = next.velocity;
      paint();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      previous = 0;
      if (canAnimate() && !frame) frame = requestAnimationFrame(tick);
      else if (!canAnimate() && frame) { cancelAnimationFrame(frame); frame = 0; }
    };
    wake.current = start;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      // Decode all six shared textures once the gallery approaches the viewport,
      // including loop copies whose initial positions are outside a phone screen.
      if (visible) viewport.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
      start();
    }, { rootMargin: '80px' });
    observer.observe(viewport);
    document.addEventListener('visibilitychange', start);
    preference.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', start);
      preference.removeEventListener('change', start);
      wake.current = () => {};
    };
  }, [count]);

  useEffect(() => {
    motion.current.paused = paused;
    if (!paused) motion.current.resumeAt = performance.now() + 900;
    wake.current();
  }, [paused]);

  if (!count) return null;

  const turn = (direction: number) => {
    motion.current.angle = normalizeAngle(motion.current.angle + direction * 360 / slots);
    motion.current.velocity = 0;
    motion.current.resumeAt = performance.now() + 1800;
    paint();
    wake.current();
  };
  const finishGesture = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    stage.current?.removeAttribute('data-dragging');
    if (current.dragged) suppressClickUntil.current = performance.now() + 450;
    if (cancelled || performance.now() - current.lastTime > 90) motion.current.velocity = 0;
    motion.current.resumeAt = performance.now() + 1400;
    if (current.target.hasPointerCapture(event.pointerId)) current.target.releasePointerCapture(event.pointerId);
    wake.current();
  };
  const open = (event: MouseEvent<HTMLAnchorElement>, product: Product) => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      onOpenProduct(product);
    }
  };

  return <section className="product-rail bb-cylinder" aria-labelledby={`${id}-heading`} aria-roledescription="carousel">
    <div className="product-rail-inner bb-cylinder-heading">
      <div className="product-rail-head bb-cylinder-head">
        <div><p className="bb-cylinder-kicker">The collector’s edit</p><h2 id={`${id}-heading`}>{title}</h2></div>
      </div>
    </div>
    <div className="bb-cylinder-stage" ref={stage} role="group" aria-label="Bestselling artworks" tabIndex={count > 1 ? 0 : undefined}
      aria-describedby={`${id}-hint`} data-single={count === 1 || undefined}
      onMouseEnter={() => { motion.current.hovered = true; wake.current(); }}
      onMouseLeave={() => { motion.current.hovered = false; wake.current(); }}
      onDragStart={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.target === event.currentTarget && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          event.preventDefault(); turn(event.key === 'ArrowRight' ? -1 : 1);
        }
      }}
      onFocusCapture={event => {
        // Pointer focus must not snap the ring: on a phone, focus arrives after the finger lifts, and turning the ring then
        // moved the tapped canvas away before its click landed, so a canvas at the side needed two taps. Only keyboard focus
        // brings its artwork forward; a tap or click opens the canvas where it is.
        if (gesture.current || !(event.target as HTMLElement).matches(':focus-visible')) return;
        motion.current.focused = true;
        const item = (event.target as HTMLElement).closest<HTMLElement>('[data-cylinder-index]');
        if (item) { motion.current.angle = -Number(item.dataset.cylinderIndex) * 360 / slots; motion.current.velocity = 0; paint(); }
        wake.current();
      }}
      onBlurCapture={event => {
        if (event.currentTarget.contains(event.relatedTarget as Node)) return;
        motion.current.focused = false;
        motion.current.resumeAt = performance.now() + 1400;
        wake.current();
      }}
      onPointerDown={event => {
        if (count < 2 || !event.isPrimary || event.button !== 0) return;
        // Visual loop copies stay out of keyboard/screen-reader focus, including mouse focus.
        if ((event.target as HTMLElement).closest('[data-loop-copy]')) event.preventDefault();
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastTime: performance.now(), dragged: false, target: event.target as HTMLElement };
        motion.current.velocity = 0;
        motion.current.focused = false;
        wake.current();
      }}
      onPointerMove={event => {
        const current = gesture.current;
        if (!current || current.id !== event.pointerId) return;
        const dx = event.clientX - current.x, dy = event.clientY - current.y;
        if (!current.dragged) {
          if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { finishGesture(event, true); return; }
          if (Math.abs(dx) < 7) return;
          current.dragged = true;
          current.target.setPointerCapture(event.pointerId);
          stage.current?.setAttribute('data-dragging', 'true');
        }
        const now = performance.now();
        const delta = dragDegrees(event.clientX - current.lastX, event.currentTarget.clientWidth);
        const seconds = Math.max((now - current.lastTime) / 1000, 0.008);
        motion.current.angle = normalizeAngle(motion.current.angle + delta);
        motion.current.velocity = Math.max(-130, Math.min(130, motion.current.velocity * 0.35 + delta / seconds * 0.65));
        current.lastX = event.clientX; current.lastTime = now;
        paintSoon();
      }}
      onPointerUp={event => finishGesture(event)}
      onPointerCancel={event => finishGesture(event, true)}
      onLostPointerCapture={event => finishGesture(event, true)}
      onPointerLeave={event => { if (gesture.current && !gesture.current.dragged) finishGesture(event, true); }}
      onClickCapture={event => {
        if (performance.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
      }}>
      <div className="bb-cylinder-world"><div className="bb-cylinder-rotor" ref={rotor}>
        {loop.map((product, index) => {
          const variants = Object.values(product.variants);
          const available = variants.filter(variant => variant.inStock);
          const price = Math.min(...(available.length ? available : variants).map(variant => variant.priceInr));
          const copy = index >= count;
          return <article className="bb-cylinder-artwork" key={`${product.id}-${index}`} data-cylinder-index={index} data-loop-copy={copy || undefined}
            style={{ '--bb-placement': `${index * 360 / slots}deg` } as CSSProperties}
            aria-hidden={copy || undefined} aria-label={`${index % count + 1} of ${count}: ${product.title}`}>
            <a className="bb-cylinder-art" href={productPath(product)} onClick={event => open(event, product)} aria-label={`View ${product.title}`} tabIndex={-1}>
              <span className="bb-wrapped-canvas" style={{ '--bb-texture': `url("${product.imageUrl.replace(/["\\\n\r]/g, encodeURIComponent)}")` } as CSSProperties}>
                <img src={product.imageUrl} alt={product.title} decoding="async" loading="lazy" draggable={false}
                  onLoad={event => {
                    const face = event.currentTarget;
                    if (face.naturalHeight) face.parentElement?.style.setProperty('--face-ratio', String(face.naturalWidth / face.naturalHeight));
                  }}/>
                {(['left', 'right', 'top', 'bottom'] as const).map(side =>
                  <span key={side} className={`bb-wrap-edge bb-wrap-${side}`} aria-hidden="true" />
                )}
              </span>
            </a>
            <div className="bb-cylinder-caption"><h3><a href={productPath(product)} tabIndex={copy ? -1 : undefined} onClick={event => open(event, product)}>{product.title}</a></h3>
              <p>{available.length ? <>From <span>{formatInr(price)}</span></> : 'Currently unavailable'}</p>
            </div>
          </article>;
        })}
      </div></div>
    </div>
    <div className="product-rail-inner bb-cylinder-footer">
      <p id={`${id}-hint`} className="bb-cylinder-hint">Drag to explore <span aria-hidden="true">↔</span><span className="sr-only"> or focus the gallery and use the arrow keys.</span></p>
      {count > 1 && <div className="bb-cylinder-controls" role="group" aria-label="Rotate artworks"><button type="button" aria-label="Previous bestseller" onClick={() => turn(1)}><ArrowLeft size={17}/></button><button type="button" aria-label="Next bestseller" onClick={() => turn(-1)}><ArrowRight size={17}/></button></div>}
      <a href="/shop?c=bestsellers" className="product-rail-all" onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onViewAll(); } }}>{allLabel} <ArrowRight size={14}/></a>
    </div>
  </section>;
}

