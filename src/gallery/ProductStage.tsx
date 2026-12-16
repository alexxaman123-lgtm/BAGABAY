import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import gsap from 'gsap';
import type { CanvasStage } from './canvasEngine';
import { closeView, flightPose, LIMITS, printedSize, ROOM, roomView, smooth, TIMING, type Pose, type Region } from './flight';
import { measureOrigin, type CanvasOrigin } from './origin';

export interface StageHandle { leave: () => Promise<void> }

interface ProductStageProps {
  handle: Ref<StageHandle>;
  imageUrl: string;
  title: string;
  family: string;
  /** Listed size in centimetres. */
  nominal: { width: number; height: number };
  view: 'close' | 'room';
  origin: CanvasOrigin | null;
  /** 'open' flies in over the page behind; 'swap' flies in from another product; undefined is a direct visit. */
  arrive?: 'open' | 'swap';
}

export const loadEngine = () => import('./canvasEngine');
/** The product view. Its `.gp-wall` and `.gp-reveal` children take part in the sequence. */
const pageOf = (stage: HTMLElement) => stage.closest<HTMLElement>('.gp')!;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const within = <T,>(work: Promise<T>, ms: number) => Promise.race([work, new Promise<null>(resolve => window.setTimeout(() => resolve(null), ms))]);

/**
 * The wall a product hangs on. One component serves every artwork: it flies the clicked canvas to the wall, lets it be
 * turned by hand, re-cuts it when the size changes and steps back to show it in a room. Without WebGL the same layout
 * shows the flat artwork, and nothing on the page depends on the 3D view having loaded.
 */
export function ProductStage({ handle, imageUrl, title, family, nominal, view, origin, arrive }: ProductStageProps) {
  const layer = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLImageElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const engine = useRef<CanvasStage | null>(null);
  const [live, setLive] = useState(false);
  const ratio = useRef(family === 'landscape' ? 1.5 : family === 'square' ? 1 : .715);
  const target = useCallback(() => printedSize(ratio.current, nominal.width, nominal.height), [nominal.width, nominal.height]);
  const state = useRef({ ...target(), back: 0, lift: 0, yaw: 0, pitch: 0, flying: 1, shadow: 1 });
  const flight = useRef<{ start: () => Pose; timeline?: gsap.core.Timeline } | null>(null);
  const frame = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; yaw: number; pitch: number } | null>(null);

  const regionBox = useCallback((): Region => {
    const outer = layer.current!.getBoundingClientRect(), box = region.current!.getBoundingClientRect();
    return { left: box.left - outer.left, top: box.top - outer.top, width: box.width, height: box.height };
  }, []);

  /** Everything visible is derived from `state`, so the 3D canvas and the photographed room can never drift apart. */
  const paint = useCallback(() => {
    frame.current = 0;
    if (!layer.current || !region.current) return;
    const s = state.current, box = regionBox();
    const near = closeView(box, s.width, s.height), far = roomView(box, s.height);
    const scale = near.scale * (far.scale / near.scale) ** s.back;
    const mounted: Pose = { x: near.x + (far.x - near.x) * s.back, y: near.y + (far.y - near.y) * s.back, scale, lift: s.lift, yaw: s.yaw, pitch: s.pitch, roll: 0, shadow: s.shadow };
    const pose = flight.current && s.flying < 1 ? flightPose(s.flying, flight.current.start(), mounted, { width: innerWidth, height: innerHeight }) : mounted;
    engine.current?.draw(pose, s.height);
    if (flat.current) Object.assign(flat.current.style, { width: `${s.width * scale}px`, height: `${s.height * scale}px`, left: `${mounted.x - box.left}px`, top: `${mounted.y - box.top}px` });
    if (room.current) {
      // The photograph is laid out at its furthest scale, then zoomed with the camera. It gives way to bare plaster up close.
      room.current.style.opacity = String(smooth(.35, .95, s.back));
      room.current.style.width = `${ROOM.width * far.scale}px`;
      const left = mounted.x - ROOM.consoleX * ROOM.width * scale;
      const top = mounted.y + (ROOM.gap + s.height / 2) * scale - ROOM.tableTop * ROOM.height * scale;
      room.current.style.transform = `translate(${left}px, ${top}px) scale(${scale / far.scale})`;
    }
  }, [regionBox]);
  const schedule = useCallback(() => { if (!frame.current) frame.current = requestAnimationFrame(paint); }, [paint]);

  const startPose = useCallback((opening = false): Pose | null => {
    const box = origin && (measureOrigin(origin) ?? (opening ? origin.start : null));
    if (!box || !layer.current) return null;
    const outer = layer.current.getBoundingClientRect();
    return { x: box.left + box.width / 2 - outer.left, y: box.top + box.height / 2 - outer.top, scale: box.height / state.current.height, lift: 0, yaw: box.yaw, pitch: 0, roll: 0, shadow: 0 };
  }, [origin]);

  // Opening
  useLayoutEffect(() => {
    let cancelled = false;
    const page = pageOf(layer.current!), wall = page.querySelector('.gp-wall'), details = page.querySelectorAll('.gp-reveal');
    const arriving = Boolean(origin && arrive) && !calm();
    if (arriving) { if (arrive === 'open') gsap.set(wall, { opacity: 0 }); gsap.set(details, { autoAlpha: 0, y: 14 }); page.setAttribute('data-arriving', ''); }
    const settle = () => { page.removeAttribute('data-arriving'); flight.current = null; state.current.flying = 1; };
    const show = () => { if (!arriving) return; gsap.to(wall, { opacity: 1, duration: .35 }); gsap.to(details, { autoAlpha: 1, y: 0, duration: .4, stagger: .03, clearProps: 'all' }); settle(); };
    paint();

    void (async () => {
      const ready = loadEngine().then(async module => ({ module, texture: await module.loadArtwork(imageUrl) }));
      ready.catch(() => {});
      let loaded = await (arriving ? within(ready, 1000) : ready).catch(() => null);
      if (cancelled) return;
      const late = !loaded;
      if (late) { show(); loaded = await ready.catch(() => null); }
      if (cancelled || !loaded || !layer.current) return; // no WebGL: the flat artwork stays
      try {
        const image = loaded.texture.image as HTMLImageElement;
        ratio.current = image.naturalWidth / image.naturalHeight;
        Object.assign(state.current, target());
        engine.current = new loaded.module.CanvasStage(layer.current, loaded.texture, state.current.width, state.current.height, () => { engine.current?.dispose(); engine.current = null; setLive(false); });
      } catch { show(); return; }
      setLive(true);
      const s = state.current, from = arriving && !late ? startPose(true) : null;
      if (from && origin) {
        flight.current = { start: () => from };
        s.flying = 0;
        paint();
        origin.element.style.visibility = 'hidden';
        flight.current.timeline = gsap.timeline({ onUpdate: schedule, onComplete: () => { settle(); schedule(); } })
          .to(s, { flying: 1, duration: TIMING.flight, ease: 'sine.inOut' }, 0)
          .to(wall, { opacity: 1, duration: .7, ease: 'power2.inOut' }, .08)
          .to(details, { autoAlpha: 1, y: 0, duration: TIMING.reveal, ease: 'power2.out', stagger: { amount: .35 }, clearProps: 'all' }, TIMING.details);
      } else {
        if (arriving && !late) show();
        paint();
        // Arriving by link: one slow quarter-turn to show the canvas is solid, then rest.
        if (!calm()) gsap.fromTo(s, { yaw: 0, lift: 0 }, { keyframes: [{ yaw: -30, lift: 26, duration: 1.1, ease: 'sine.inOut' }, { yaw: 0, lift: 0, duration: 1.3, ease: 'sine.inOut' }], delay: .35, onUpdate: schedule });
      }
    })();

    // Anyone in a hurry can finish the sequence early with a tap, a scroll or a key.
    const hurry = () => flight.current?.timeline?.timeScale(7);
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    const armed = window.setTimeout(() => events.forEach(name => window.addEventListener(name, hurry, { passive: true })), 250);
    const observer = new ResizeObserver(() => { engine.current?.resize(); schedule(); });
    observer.observe(layer.current!); observer.observe(region.current!);
    return () => {
      cancelled = true;
      window.clearTimeout(armed);
      events.forEach(name => window.removeEventListener(name, hurry));
      observer.disconnect();
      cancelAnimationFrame(frame.current); frame.current = 0;
      flight.current?.timeline?.kill(); flight.current = null;
      gsap.killTweensOf(state.current); gsap.killTweensOf([wall, ...details]);
      gsap.set([wall, ...details], { clearProps: 'all' });
      page.removeAttribute('data-arriving');
      engine.current?.dispose(); engine.current = null;
      if (origin) { origin.element.style.visibility = ''; }
    };
    // A stage belongs to one artwork; a different one gets a new stage.
  }, []);

  // Another size: the canvas is re-cut at the new size and grows or shrinks on the wall.
  useEffect(() => {
    const size = target(), s = state.current;
    engine.current?.setSize(size.width, size.height);
    if (Math.abs(size.height - s.height) < .01) { schedule(); return; }
    gsap.to(s, { ...size, duration: calm() ? 0 : TIMING.resize, ease: 'power3.inOut', onUpdate: schedule, overwrite: 'auto' });
  }, [target, schedule]);

  // Stepping back into the room, or up to the canvas.
  useEffect(() => {
    gsap.to(state.current, { back: view === 'room' ? 1 : 0, duration: calm() ? 0 : TIMING.view, ease: 'power2.inOut', onUpdate: schedule, overwrite: 'auto' });
  }, [view, schedule]);

  // Closing: the same path in reverse, back to wherever the canvas hangs now.
  useImperativeHandle(handle, () => ({
    leave: () => new Promise<void>(resolve => {
      const stage = layer.current, page = stage && pageOf(stage), s = state.current;
      const wall = page?.querySelector('.gp-wall'), details = page?.querySelectorAll('.gp-reveal');
      if (!page || !stage || !wall || calm()) { resolve(); return; }
      flight.current?.timeline?.kill();
      page.setAttribute('data-leaving', '');
      const onScreen = stage.getBoundingClientRect().top > -innerHeight * .5;
      const home = engine.current && onScreen ? startPose() : null;
      if (!home) { gsap.to(page, { opacity: 0, duration: .35, onComplete: resolve }); return; }
      gsap.killTweensOf(s);
      let latest = home;
      flight.current = { start: () => (latest = startPose() ?? latest) }; // the carousel keeps turning, so keep looking
      gsap.timeline({ onUpdate: schedule, onComplete: () => { if (origin) origin.element.style.visibility = ''; resolve(); } })
        .to(details ?? [], { opacity: 0, duration: .22 }, 0)
        .to(s, { flying: 0, yaw: 0, pitch: 0, lift: 0, back: 0, duration: TIMING.close, ease: 'sine.inOut' }, 0)
        .to(wall, { opacity: 0, duration: .55, ease: 'power1.inOut' }, TIMING.close - .6);
    }),
  }), [origin, schedule, startPose]);

  const rest = () => gsap.to(state.current, { yaw: 0, pitch: 0, lift: 0, duration: 1.5, delay: .9, ease: 'power2.inOut', onUpdate: schedule, overwrite: 'auto' });
  const turnTo = (yaw: number, pitch: number) => {
    const limit = (value: number, most: number) => most * Math.tanh(value / most); // eases into the end stops
    gsap.to(state.current, { yaw: limit(yaw, LIMITS.yaw), pitch: limit(pitch, LIMITS.pitch), lift: 14, duration: .3, ease: 'power2.out', onUpdate: schedule, overwrite: 'auto' });
  };
  const release = (event: PointerEvent) => { if (drag.current?.id === event.pointerId) { drag.current = null; region.current?.removeAttribute('data-turning'); rest(); } };
  const keys = (event: KeyboardEvent) => {
    const step = ({ ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] } as Record<string, [number, number]>)[event.key];
    if (!step || !engine.current) return;
    event.preventDefault();
    turnTo(state.current.yaw + step[0], state.current.pitch + step[1]);
    rest();
  };

  return <>
    <div className="gp-scene" aria-hidden="true"><div className="gp-photo" ref={room}><img src="/assets/intro/wall-centered.webp" alt="" decoding="async" /></div></div>
    <div className="gp-region" ref={region} data-live={live || undefined} tabIndex={live ? 0 : undefined} role={live ? 'application' : undefined}
      aria-label={live ? `3D view of ${title}. Use the arrow keys to turn it.` : undefined}
      onKeyDown={keys}
      onPointerDown={event => {
        if (!engine.current || !event.isPrimary || event.button !== 0 || flight.current) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: state.current.yaw, pitch: state.current.pitch };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const from = drag.current;
        if (!from || from.id !== event.pointerId) return;
        const dx = event.clientX - from.x, dy = event.clientY - from.y;
        if (Math.hypot(dx, dy) < 4) return;
        event.currentTarget.setAttribute('data-turning', '');
        const reach = Math.min(420, event.currentTarget.clientWidth);
        turnTo(from.yaw + dx / reach * 150, from.pitch + dy / reach * 80);
      }}
      onPointerUp={release} onPointerCancel={release}>
      <img className="gp-flat" ref={flat} src={imageUrl} alt={title} fetchPriority="high" decoding="async" draggable={false}
        onLoad={event => { const image = event.currentTarget; if (!image.naturalHeight || engine.current) return; ratio.current = image.naturalWidth / image.naturalHeight; Object.assign(state.current, target()); schedule(); }} />
    </div>
    <div className="gp-layer" ref={layer} aria-hidden="true" />
  </>;
}
