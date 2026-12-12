import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import type { Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { productPath } from '../utils/seo';
import { bestsellerArtwork } from './bestsellerArtwork';
import { advanceCylinder, dragDegrees, normalizeAngle, drumGeometry, stripPose } from './bestsellerMotion';
import './BestsellerCylinder.css';

interface BestsellerCylinderProps {
  id: string;
  title: string;
  allLabel: string;
  products: Product[];
  onOpenProduct: (product: Product) => void;
  onViewAll: () => void;
}

type Gesture = { id: number; x: number; y: number; lastX: number; lastTime: number; dragged: boolean; target: HTMLElement };

const STRIPS = 7;
export function BestsellerCylinder({ id, title, allLabel, products, onOpenProduct, onViewAll }: BestsellerCylinderProps) {
  const featured = products.slice(0, 6);
  const stage = useRef<HTMLDivElement>(null);
  const rotor = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClickUntil = useRef(0);
  const motion = useRef({ angle: 12, velocity: 0, resumeAt: 0, focused: false });
  const wake = useRef<() => void>(() => {});
  const [paused, setPaused] = useState(false);
  const count = featured.length;
  const loop = count > 1 ? [...featured, ...featured] : featured;
  const slots = loop.length;

  const paint = () => {
    if (rotor.current) rotor.current.style.transform = `rotateY(${motion.current.angle}deg)`;
    // Depth/shadow belong to the front of the drum only: fade them out as a
    // canvas turns away, so nothing shows through from the back.
    stage.current?.querySelectorAll<HTMLElement>('.bb-cylinder-artwork').forEach((el, index) => {
      const depth = el.querySelector<HTMLElement>('.bb-cylinder-depth');
      if (!depth) return;
      const facing = Math.cos((motion.current.angle + index * 360 / Math.max(slots, 1)) * Math.PI / 180);
      depth.style.opacity = String(Math.max(0, Math.min(1, (facing - 0.08) * 2.2)));
      depth.style.visibility = facing > 0.08 ? 'visible' : 'hidden';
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
      const width = viewport.querySelector<HTMLElement>('.bb-cylinder-art')?.offsetWidth ?? 0;
      viewport.querySelectorAll<HTMLElement>('.bb-cylinder-strip').forEach(strip => {
        const index = Number(strip.dataset.strip);
        const offset = ((index + 0.5) / STRIPS - 0.5) * width;
        const { x, z, yaw } = stripPose(offset, radius);
        strip.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${yaw}deg)`;
      });
      // Size the canvas edge box to the actual artwork rect inside the
      // contained texture, and seat it at the curved surface depth of the
      // artwork's side edge so the side planes attach flush.
      viewport.querySelectorAll<HTMLElement>('.bb-cylinder-artwork').forEach(artwork => {
        const art = artwork.querySelector<HTMLElement>('.bb-cylinder-art');
        const depth = artwork.querySelector<HTMLElement>('.bb-cylinder-depth');
        if (!art || !depth) return;
        const ratio = Number(getComputedStyle(art).getPropertyValue('--bb-ratio')) || 1;
        const boxW = art.offsetWidth, boxH = art.offsetHeight;
        const texW = Math.min(boxW, boxH * ratio), texH = Math.min(boxH, boxW / ratio);
        const innerW = texW * 0.89, innerH = texH * 0.92;
        depth.style.setProperty('--bb-edge-w', `${innerW}px`);
        depth.style.setProperty('--bb-edge-h', `${innerH}px`);
        depth.style.setProperty('--bb-edge-z', `${stripPose(innerW / 2, radius).z}px`);
        // Sample the artwork's own edge colours once for the wrapped sides.
        const img = artwork.querySelector<HTMLImageElement>('img');
        if (img && !depth.dataset.sampled) {
          const sample = () => {
            try {
              const c = document.createElement('canvas'); c.width = 60; c.height = 60;
              const ctx = c.getContext('2d'); if (!ctx) return;
              ctx.drawImage(img, 0, 0, 60, 60);
              const avg = (x: number) => {
                const d = ctx.getImageData(x, 6, 2, 48).data;
                let r = 0, g = 0, b = 0, n = 0;
                for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
                return n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : '#8a8378';
              };
              depth.style.setProperty('--bb-edge-l', avg(5));
              depth.style.setProperty('--bb-edge-r', avg(53));
              const grad = (x: number) => {
                const stops: string[] = [];
                for (let seg = 0; seg < 8; seg++) {
                  const d = ctx.getImageData(x, 4 + seg * 7, 2, 6).data;
                  let r = 0, g = 0, b = 0, n = 0;
                  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
                  stops.push(n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)}) ${seg * 12.5}% ${(seg + 1) * 12.5}%` : '#8a8378');
                }
                return `linear-gradient(180deg, ${stops.join(',')})`;
              };
              depth.style.setProperty('--bb-edge-l-grad', grad(5));
              depth.style.setProperty('--bb-edge-r-grad', grad(53));
              depth.dataset.sampled = '1';
            } catch { /* keep fallback colour */ }
          };
          if (img.complete && img.naturalWidth) sample(); else img.addEventListener('load', sample, { once: true });
        }
      });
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
    const canAnimate = () => visible && !document.hidden && !preference.matches && !paused && !motion.current.focused && !gesture.current;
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
  }, [count, paused]);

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
        {count > 1 && <button className="bb-cylinder-motion" type="button" aria-label={paused ? 'Play artwork rotation' : 'Pause artwork rotation'} aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? <Play size={13}/> : <Pause size={13}/>}<span>{paused ? 'Play' : 'Pause'}</span></button>}
      </div>
    </div>
    <div className="bb-cylinder-stage" ref={stage} role="group" aria-label="Bestselling artworks" tabIndex={count > 1 ? 0 : undefined}
      aria-describedby={`${id}-hint`} data-single={count === 1 || undefined}
      onDragStart={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.target === event.currentTarget && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          event.preventDefault(); turn(event.key === 'ArrowRight' ? -1 : 1);
        }
      }}
      onFocusCapture={event => {
        // Pointer focus must not snap the ring. Keyboard focus brings its artwork forward.
        if (gesture.current) return;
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
        paint();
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
          const asset = bestsellerArtwork(product);
          const variants = Object.values(product.variants);
          const available = variants.filter(variant => variant.inStock);
          const price = Math.min(...(available.length ? available : variants).map(variant => variant.priceInr));
          const copy = index >= count;
          return <article className="bb-cylinder-artwork" key={`${product.id}-${index}`} data-cylinder-index={index} data-loop-copy={copy || undefined}
            style={{ '--bb-placement': `${index * 360 / slots}deg` } as CSSProperties}
            aria-hidden={copy || undefined} aria-label={`${index % count + 1} of ${count}: ${product.title}`}>
            <a className="bb-cylinder-art" href={productPath(product)} onClick={event => open(event, product)} aria-label={`View ${product.title}`} tabIndex={-1} style={{ '--bb-texture': `url("${asset.src.replace(/["\\\n\r]/g, encodeURIComponent)}")`, '--bb-ratio': (asset.width ?? 1) / (asset.height ?? 1) } as CSSProperties}>
              <span className="bb-cylinder-depth" aria-hidden="true"><i className="d-shadow" /><i className="d-edge d-l" /><i className="d-edge d-r" /><i className="d-edge d-t" /><i className="d-edge d-b" /></span>
              <span className="bb-cylinder-wrap" aria-hidden="true" style={{ '--bb-strip-count': STRIPS, '--bb-texture': `url("${asset.src.replace(/["\\\n\r]/g, encodeURIComponent)}")` } as CSSProperties}>
                {Array.from({ length: STRIPS }, (_, strip) =>
                  <span key={strip} className="bb-cylinder-strip" data-strip={strip} style={{ '--bb-strip': strip } as CSSProperties}><span /></span>
                )}
              </span>
              <img src={asset.src} width={asset.width} height={asset.height} alt={product.title} decoding="async" loading="lazy" draggable={false}/>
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

