import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CanvasStage } from './canvasEngine';
import type { Packing } from './packing';
import './packing.css';
import { flightPose, printedSize, TILT, TIMING, type Pose, type Region } from './flight';
import { between, detailView, hangIn, roomImage, slidesFor, turnView } from './rooms';
import { measureOrigin, type CanvasOrigin } from './origin';
import type { FrameColour } from '../types/commerce';
import { FLAT_FRAME, frameMargin, PROFILE, type Finish } from './finish';

export interface StageHandle {
  /** Puts the canvas back where it was hanging before the product opened. */
  leave: () => Promise<void>;
  /** Packs the canvas into its box and sends the box to the bag. Over at once where there is no 3D or motion is not wanted. */
  pack: () => Promise<void>;
}

interface ProductStageProps {
  handle: Ref<StageHandle>;
  imageUrl: string;
  title: string;
  family: string;
  category: string;
  /** Size on show, centimetres, and the 24 × 36 (or 36 × 36) the rooms are composed around. */
  nominal: { width: number; height: number };
  reference: { width: number; height: number };
  /** Photographs that stand in for the two 3D views when WebGL is not available. */
  angleUrl?: string;
  closeupUrl?: string;
  origin: CanvasOrigin | null;
  /** 'open' flies in over the page behind; 'swap' flies in from another product; undefined is a direct visit. */
  arrive?: 'open' | 'swap';
  /** The finish chosen: stretched, or a black, gold or white box or floater frame. Drawn in every room. */
  finish?: Finish;
}

export const loadEngine = () => import('./canvasEngine');
const loadPacking = () => import('./packing');
/** The whole scene is worth seeing once; after that it moves on faster. */
let packedBefore = false;
/** The product view. Its `.gp-wall` and `.gp-reveal` children take part in the sequence. */
const pageOf = (stage: HTMLElement) => stage.closest<HTMLElement>('.gp')!;
/** Exact width of one slide; clientWidth is rounded, which would leave the canvas a hair off its wall. */
const slideWidth = (rail: HTMLElement) => rail.getBoundingClientRect().width || 1;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const within = <T,>(work: Promise<T>, ms: number) => Promise.race([work, new Promise<null>(resolve => window.setTimeout(() => resolve(null), ms))]);
const turnsAway = (yaw: number) => ((yaw + 180) % 360 + 360) % 360 - 180;

/**
 * The product gallery. Six places, one canvas: rooms scroll past natively underneath while a single 3D canvas, drawn on a
 * layer above them, hangs in each, lifts off with the swipe and settles on the next wall. Everything is derived from the
 * scroll position, so touch, trackpad, mouse, keyboard and buttons all drive the same movement. Without WebGL each room
 * shows the flat artwork and the two 3D views fall back to photographs.
 */
export function ProductStage({ handle, imageUrl, title, family, category, nominal, reference, angleUrl, closeupUrl, origin, arrive, finish = 'stretched' }: ProductStageProps) {
  const finishNow = useRef(finish);
  finishNow.current = finish;
  const [slides] = useState(() => slidesFor(category));
  const layer = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const engine = useRef<CanvasStage | null>(null);
  const [live, setLive] = useState(false);
  /** The other rooms are fetched once the first one is up. */
  const [settled, setSettled] = useState(!arrive);
  const [index, setIndex] = useState(0);
  const ratio = useRef(family === 'landscape' ? 1.5 : family === 'square' ? 1 : .715);
  const pixels = useRef(family === 'square' ? 942 : 860);
  const target = useCallback(() => printedSize(ratio.current, nominal.width, nominal.height), [nominal.width, nominal.height]);
  const state = useRef({ ...target(), yaw: 0, pitch: 0, flying: 1 });
  const flight = useRef<{ start: () => Pose; timeline?: gsap.core.Timeline } | null>(null);
  const frame = useRef(0);
  const resting = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; yaw: number; pitch: number; speed: number; time: number } | null>(null);
  const pull = useRef<{ id: number; x: number; from: number; moved: boolean; speed: number; last: number; time: number } | null>(null);
  const glide = useRef<gsap.core.Tween | null>(null);
  const packing = useRef<{ running?: Packing; sheet: HTMLElement } | null>(null);

  const stageBox = useCallback((): Region => ({ left: 0, top: 0, width: region.current!.clientWidth, height: region.current!.clientHeight }), []);
  const fullHeight = useCallback(() => printedSize(ratio.current, reference.width, reference.height).height, [reference.width, reference.height]);

  /** Where the canvas is for a given place in the gallery. Everything visible comes from here. */
  const poseAt = useCallback((place: number): Pose => {
    const box = stageBox(), s = state.current, density = Math.min(window.devicePixelRatio || 1, 3);
    const view = (i: number): Pose => {
      const slide = slides[i];
      if (slide.kind === 'room') return hangIn(slide, box, s.height, fullHeight()).pose;
      const full = printedSize(ratio.current, reference.width, reference.height);
      if (slide.kind === 'detail') { const pose = detailView(box, full.width, full.height, pixels.current, density); return { ...pose, scale: pose.scale * full.height / s.height }; }
      const pose = turnView(box, full.width, full.height, pixels.current, density);
      // Alone, every size is shown equally large; the hand turns it on top of its resting angle.
      return { ...pose, scale: pose.scale * full.height / s.height, yaw: pose.yaw + s.yaw, pitch: pose.pitch + s.pitch };
    };
    const near = Math.round(place), settled = Math.abs(place - near) < .0015, i = Math.min(slides.length - 1, Math.max(0, settled ? near : Math.floor(place))), f = place - i;
    return settled || i === slides.length - 1 ? view(i) : between(view(i), view(i + 1), f, box.width, i % 2 ? 1 : -1, calm());
  }, [slides, stageBox, fullHeight, reference.width, reference.height]);

  const place = () => track.current ? Math.max(0, track.current.scrollLeft / slideWidth(track.current)) : 0;

  const paint = useCallback((rest = false) => {
    frame.current = 0;
    if (!layer.current || !region.current || !track.current || !region.current.clientWidth) return;
    const s = state.current, at = place(), mounted = poseAt(at);
    const pose = flight.current && s.flying < 1 ? flightPose(s.flying, flight.current.start(), mounted, { width: innerWidth, height: innerHeight }) : mounted;
    const detail = slides.findIndex(slide => slide.kind === 'detail');
    engine.current?.draw(pose, s.height, s.flying < 1 ? 0 : Math.max(0, 1 - Math.abs(at - detail)), rest);
    const near = Math.round(at);
    setIndex(was => was === near ? was : near);
  }, [poseAt, slides]);
  const schedule = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(() => paint());
    window.clearTimeout(resting.current);
    resting.current = window.setTimeout(() => paint(true), 180);
  }, [paint]);

  /** Lays the photographs, and the flat artworks that hang in them until the 3D canvas is ready. */
  const layout = useCallback(() => {
    if (!region.current || !track.current || !region.current.clientWidth) return;
    const box = stageBox(), s = state.current;
    slides.forEach((slide, i) => {
      const element = track.current!.children[i] as HTMLElement | undefined;
      if (!element || slide.kind !== 'room') return;
      const { image, pose } = hangIn(slide, box, s.height, fullHeight()), flat = element.querySelector<HTMLElement>('.gv-flat');
      element.querySelectorAll<HTMLElement>('.gv-room').forEach(photo => Object.assign(photo.style, { left: `${image.left}px`, top: `${image.top}px`, width: `${image.width}px`, height: `${image.height}px` }));
      const near = element.querySelector<HTMLElement>('.gv-near');
      if (near) { // the wall right around the canvas, which is lit before the rest of the room
        const full = fullHeight() * pose.scale, at = `${(pose.x - image.left).toFixed(0)}px ${(pose.y - image.top - full * .06).toFixed(0)}px`;
        near.style.maskImage = near.style.webkitMaskImage = `radial-gradient(ellipse ${(full * 1.5).toFixed(0)}px ${(full * .7).toFixed(0)}px at ${at}, #000, #000b 45%, #0004 75%, transparent)`;
      }
      if (flat) {
        // Without WebGL the frame is drawn around the flat picture, to the same proportions.
        const rim = frameMargin(finishNow.current) * pose.scale, look = FLAT_FRAME[finishNow.current.split('-')[1] as FrameColour], gap = finishNow.current.startsWith('floater') ? Math.max(1, PROFILE.floater.gap * pose.scale) : 0;
        Object.assign(flat.style, { left: `${pose.x}px`, top: `${pose.y}px`, width: `${s.width * pose.scale}px`, height: `${s.height * pose.scale}px`,
          boxShadow: rim ? `0 0 0 ${gap.toFixed(1)}px #080503, 0 0 0 ${rim.toFixed(1)}px ${look.face}, 0 0 0 ${(rim + .7).toFixed(1)}px ${look.edge}, 0 ${(rim * .6).toFixed(1)}px ${(rim * 2.4).toFixed(1)}px #1c120a59` : '' });
      }
    });
    // Only the canvas itself turns under a finger. Everything around it, and at least 14% at each side, swipes to the next room.
    const hand = track.current.querySelector<HTMLElement>('.gv-turn');
    if (hand) {
      const full = printedSize(ratio.current, reference.width, reference.height), pose = turnView(box, full.width, full.height, pixels.current, Math.min(window.devicePixelRatio || 1, 3));
      const width = Math.min(full.width * pose.scale + 16, box.width * .72), height = Math.min(full.height * pose.scale + 24, box.height);
      Object.assign(hand.style, { left: `${pose.x - width / 2}px`, top: `${pose.y - height / 2}px`, width: `${width}px`, height: `${height}px` });
    }
    if (layer.current && engine.current) engine.current.resize({ stage: box, surface: { width: layer.current.clientWidth, height: layer.current.clientHeight } });
  }, [slides, stageBox, fullHeight, reference.width, reference.height]);

  const startPose = useCallback((opening = false): Pose | null => {
    const box = origin && (measureOrigin(origin) ?? (opening ? origin.start : null));
    if (!box || !layer.current) return null;
    const outer = layer.current.getBoundingClientRect();
    return { x: box.left + box.width / 2 - outer.left, y: box.top + box.height / 2 - outer.top, scale: box.height / state.current.height, lift: 0, yaw: box.yaw, pitch: 0, roll: 0, shadow: 0 };
  }, [origin]);

  // Opening
  useLayoutEffect(() => {
    let cancelled = false;
    const page = pageOf(layer.current!), wall = page.querySelector('.gp-wall'), details = page.querySelectorAll('.gp-reveal'), rooms = region.current!;
    const near = rooms.querySelector('.gv-near'), whole = rooms.querySelector<HTMLImageElement>('.gv-whole');
    const arriving = Boolean(origin && arrive) && !calm();
    if (arriving) { gsap.set([near, whole, ...(arrive === 'open' ? [wall] : [])], { opacity: 0 }); gsap.set(details, { autoAlpha: 0, y: 14 }); page.setAttribute('data-arriving', ''); }
    const settle = () => { page.removeAttribute('data-arriving'); gsap.set([near, whole], { clearProps: 'opacity' }); flight.current = null; state.current.flying = 1; layout(); paint(); setSettled(true); };
    const show = () => { if (!arriving) return; gsap.to([wall, whole], { opacity: 1, duration: .35, clearProps: 'opacity' }); gsap.to(details, { autoAlpha: 1, y: 0, duration: .4, stagger: .03, clearProps: 'all' }); settle(); };
    layout();

    void (async () => {
      const ready = loadEngine().then(async module => ({ module, texture: await module.loadArtwork(imageUrl) }));
      ready.catch(() => {});
      let loaded = await (arriving ? within(ready, 1000) : ready).catch(() => null);
      if (cancelled) return;
      const late = !loaded;
      if (late) { show(); loaded = await ready.catch(() => null); }
      if (cancelled || !loaded || !layer.current) return; // no WebGL: the flat artworks stay
      try {
        const image = loaded.texture.image as HTMLImageElement;
        ratio.current = image.naturalWidth / image.naturalHeight;
        pixels.current = Math.max(image.naturalWidth, image.naturalHeight);
        Object.assign(state.current, target());
        engine.current = new loaded.module.CanvasStage(layer.current, loaded.texture, state.current.width, state.current.height, () => { engine.current?.dispose(); engine.current = null; setLive(false); });
        engine.current.setFinish(finishNow.current);
      } catch { show(); return; }
      layout();
      setLive(true);
      const s = state.current, from = arriving && !late ? startPose(true) : null;
      if (from && origin) {
        flight.current = { start: () => from };
        s.flying = 0;
        // The first frame uploads the artwork to the graphics card and can take a moment. It is drawn exactly over the
        // clicked canvas, and the clock only starts two frames later, so that moment never shows up as a jump.
        paint();
        origin.element.style.visibility = 'hidden';
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        if (cancelled || !flight.current) return;
        // Drawn in the same tick that moves the wall and the room, so the canvas and its surroundings never drift a frame apart.
        flight.current.timeline = gsap.timeline({ onUpdate: () => paint(), onComplete: () => { settle(); schedule(); } })
          .to(s, { flying: 1, duration: TIMING.flight, ease: 'sine.inOut' }, 0)
          // The bare wall first, then the wall around the canvas, then the furniture and the light of the whole room.
          .to(wall, { opacity: 1, duration: .6, ease: 'power2.inOut' }, .04)
          .to(near, { opacity: 1, duration: .95, ease: 'sine.inOut' }, 1)
          .to(whole, { opacity: 1, duration: 1.05, ease: 'sine.inOut' }, 1.65)
          .to(details, { autoAlpha: 1, y: 0, duration: TIMING.reveal, ease: 'power2.out', stagger: { amount: .35 }, clearProps: 'all' }, TIMING.details);
      } else {
        if (arriving && !late) show();
        schedule();
      }
    })();

    // Anyone in a hurry can finish the sequence early with a tap, a scroll or a key.
    const hurry = () => flight.current?.timeline?.timeScale(7);
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    const armed = window.setTimeout(() => events.forEach(name => window.addEventListener(name, hurry, { passive: true })), 250);
    page.addEventListener('scroll', hurry, { passive: true });
    const observer = new ResizeObserver(() => { const keep = Math.round(place()); layout(); if (!pull.current && !glide.current && track.current && Math.abs(place() - keep) > .002) track.current.scrollLeft = keep * slideWidth(track.current); paint(); });
    observer.observe(layer.current!); observer.observe(region.current!);
    return () => {
      cancelled = true;
      window.clearTimeout(armed); window.clearTimeout(resting.current);
      events.forEach(name => window.removeEventListener(name, hurry)); page.removeEventListener('scroll', hurry);
      observer.disconnect();
      cancelAnimationFrame(frame.current); frame.current = 0;
      flight.current?.timeline?.kill(); flight.current = null;
      glide.current?.kill();
      gsap.killTweensOf(state.current); gsap.killTweensOf([wall, near, whole, ...details]);
      gsap.set([wall, near, whole], { clearProps: 'opacity' }); gsap.set(details, { clearProps: 'all' });
      page.removeAttribute('data-arriving');
      packing.current?.running?.stop(); packing.current?.sheet.remove(); packing.current = null;
      engine.current?.dispose(); engine.current = null;
      if (origin) { origin.element.style.visibility = ''; }
    };
    // A stage belongs to one artwork; a different one gets a new stage.
  }, []);

  // Another finish: the frame changes on the wall straight away, in every room.
  useEffect(() => {
    engine.current?.setFinish(finish);
    if (!engine.current) layout();
    schedule();
  }, [finish, layout, schedule]);

  // Another size: the canvas is re-cut at the new size and grows or shrinks on the wall.
  useEffect(() => {
    const size = target(), s = state.current;
    engine.current?.setSize(size.width, size.height);
    if (Math.abs(size.height - s.height) < .01) { schedule(); return; }
    gsap.to(s, { width: size.width, height: size.height, duration: calm() ? 0 : TIMING.resize, ease: 'power3.inOut', onUpdate: () => { if (!engine.current) layout(); schedule(); }, overwrite: 'auto' });
  }, [target, schedule, layout]);

  // The box is fetched as soon as the canvas is up, and got ready on the graphics card once the room has come to rest, so
  // nobody waits for it and the flight to the wall is not disturbed.
  useEffect(() => { if (live && !calm()) void loadPacking().then(module => module.fetchPacking()).catch(() => {}); }, [live]);
  useEffect(() => {
    if (!live || !settled || calm()) return;
    const timer = window.setTimeout(() => { const own = engine.current; if (own) void loadPacking().then(module => module.readyPacking(own.surface)).catch(() => {}); }, 400);
    return () => window.clearTimeout(timer);
  }, [live, settled]);

  // Closing: the same path in reverse, from whichever room the canvas is in, back to wherever it hangs now.
  useImperativeHandle(handle, () => ({
    pack: async () => {
      const stage = layer.current, shell = stage?.closest<HTMLElement>('.storefront-shell'), own = engine.current;
      if (!stage || !shell || !own || calm() || flight.current || packing.current) return;
      glide.current?.kill(); gsap.killTweensOf(state.current);
      // Everything but the canvas leaves the wall at once. On a slow line that is also the time the box needs to get here.
      shell.setAttribute('data-packing', 'on');
      const back = () => { shell.setAttribute('data-packing', 'off'); window.setTimeout(() => { if (shell.getAttribute('data-packing') === 'off') shell.removeAttribute('data-packing'); }, 450); };
      const module = await within(loadPacking().then(async m => { await m.readyPacking(own.surface); return m; }), 3500).catch(() => null);
      if (!module || engine.current !== own || packing.current) { back(); return; }
      const outer = stage.getBoundingClientRect(), pose = poseAt(place()), sheet = document.createElement('div'), bag = shell.querySelector<HTMLElement>('.hdr-bag');
      sheet.className = 'pack'; sheet.setAttribute('aria-hidden', 'true');
      // The blank wall is the very piece of wall that is behind the page now, so it stands still while everything on it goes.
      sheet.style.setProperty('--wall-y', pageOf(stage).style.getPropertyValue('--wall-y') || `${Math.round(document.body.getBoundingClientRect().top)}px`);
      shell.append(sheet);
      packing.current = { sheet };
      const running = await module.pack(own.lend(), sheet, { x: outer.left + pose.x - sheet.clientWidth / 2, y: sheet.clientHeight / 2 - outer.top - pose.y, z: pose.lift + pose.scale, yaw: turnsAway(pose.yaw), pitch: pose.pitch, roll: pose.roll, scale: pose.scale },
        () => bag?.getBoundingClientRect(), packedBefore);
      packedBefore = true; packing.current = { sheet, running };
      // Anyone in a hurry can finish it with a tap, a scroll or a key.
      const hurry = (event: Event) => { if (event.cancelable && event.type !== 'keydown') event.preventDefault(); event.stopPropagation(); running.hurry(); };
      const armed = window.setTimeout(() => { for (const name of ['pointerdown', 'wheel', 'touchmove']) sheet.addEventListener(name, hurry, { passive: false }); window.addEventListener('keydown', hurry, true); }, 250);
      await running.done;
      window.clearTimeout(armed); window.removeEventListener('keydown', hurry, true); back();
      if (!packing.current) return; // the page has gone meanwhile
      packing.current = null;
      layout(); paint(true);
      if (bag) gsap.fromTo(bag, { scale: 1.34 }, { scale: 1, duration: .7, ease: 'elastic.out(1.1, .42)', clearProps: 'transform' });
      gsap.to(sheet, { opacity: 0, duration: .42, ease: 'power1.inOut', onComplete: () => sheet.remove() });
    },
    leave: () => new Promise<void>(resolve => {
      packing.current?.running?.stop(); packing.current?.sheet.remove(); packing.current = null;
      const stage = layer.current, page = stage && pageOf(stage), s = state.current;
      const wall = page?.querySelector('.gp-wall'), details = page?.querySelectorAll('.gp-reveal');
      if (!page || !stage || !wall || calm()) { resolve(); return; }
      flight.current?.timeline?.kill(); glide.current?.kill();
      page.setAttribute('data-leaving', '');
      layout();
      const onScreen = stage.getBoundingClientRect().top > -innerHeight * .5;
      const home = engine.current && onScreen ? startPose() : null;
      if (!home) { gsap.to(page, { opacity: 0, duration: .35, onComplete: resolve }); return; }
      gsap.killTweensOf(s);
      s.yaw = turnsAway(s.yaw);
      let latest = home;
      flight.current = { start: () => (latest = startPose() ?? latest) }; // the carousel keeps turning, so keep looking
      // In the first room the furniture goes before the wall; further along, the whole view fades as one.
      const first = Math.round(place()) === 0, near = region.current?.querySelector('.gv-near') ?? null, whole = region.current?.querySelector('.gv-whole') ?? null;
      if (first) gsap.set(near, { opacity: 1 });
      const back = gsap.timeline({ onUpdate: () => paint(), onComplete: () => { if (origin) origin.element.style.visibility = ''; resolve(); } })
        .to(details ?? [], { opacity: 0, duration: .22 }, 0)
        .to(s, { flying: 0, yaw: 0, pitch: 0, duration: TIMING.close, ease: 'sine.inOut' }, 0)
        .to(wall, { opacity: 0, duration: .55, ease: 'power1.inOut' }, TIMING.close - .6);
      if (first) back.to(whole, { opacity: 0, duration: .45, ease: 'sine.inOut' }, .04).to(near, { opacity: 0, duration: .5, ease: 'sine.inOut' }, .28);
      else back.to(region.current, { opacity: 0, duration: .5, ease: 'sine.inOut' }, .12);
    }),
  }), [origin, paint, startPose, layout, poseAt]);

  /* ---- Moving between rooms ---- */
  const go = useCallback((next: number, speed = 1) => {
    const rail = track.current;
    if (!rail) return;
    const left = Math.min(slides.length - 1, Math.max(0, next)) * slideWidth(rail);
    glide.current?.kill();
    if (calm()) { rail.scrollLeft = left; return; }
    rail.style.scrollSnapType = 'none';
    const done = () => { rail.style.scrollSnapType = ''; glide.current = null; };
    glide.current = gsap.to(rail, { scrollLeft: left, duration: TIMING.slide * speed, ease: speed < 1 ? 'power2.out' : 'power2.inOut', onComplete: done, onInterrupt: done });
  }, [slides.length]);
  // A finger or trackpad always wins over a running animation. Sideways wheel movement belongs to the gallery, not the page.
  useEffect(() => {
    const rail = track.current!;
    const stop = () => glide.current?.kill();
    const wheel = (event: WheelEvent) => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) { event.stopPropagation(); stop(); } };
    rail.addEventListener('touchstart', stop, { passive: true });
    rail.addEventListener('wheel', wheel, { passive: true });
    return () => { rail.removeEventListener('touchstart', stop); rail.removeEventListener('wheel', wheel); };
  }, []);

  const railDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || flight.current) return;
    glide.current?.kill();
    pull.current = { id: event.pointerId, x: event.clientX, from: event.currentTarget.scrollLeft, moved: false, speed: 0, last: event.clientX, time: performance.now() };
  };
  const railMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = pull.current;
    if (!from || from.id !== event.pointerId) return;
    const dx = event.clientX - from.x, rail = event.currentTarget;
    if (!from.moved) { if (Math.abs(dx) < 5) return; from.moved = true; rail.setPointerCapture(event.pointerId); rail.style.scrollSnapType = 'none'; rail.setAttribute('data-pulling', ''); }
    const now = performance.now();
    from.speed = from.speed * .6 + (event.clientX - from.last) / Math.max(1, now - from.time) * .4; from.last = event.clientX; from.time = now;
    rail.scrollLeft = from.from - dx;
  };
  const railUp = (event: PointerEvent<HTMLDivElement>) => {
    const from = pull.current, rail = event.currentTarget;
    if (!from || from.id !== event.pointerId) return;
    pull.current = null; rail.removeAttribute('data-pulling');
    if (!from.moved) return;
    const start = Math.round(from.from / slideWidth(rail)), now = rail.scrollLeft / slideWidth(rail);
    const aim = performance.now() - from.time < 90 && Math.abs(from.speed) > .35 ? start - Math.sign(from.speed) : Math.round(now);
    go(Math.min(start + 1, Math.max(start - 1, aim)), .6);
  };

  /* ---- Turning the canvas by hand ---- */
  const spin = (yaw: number, pitch: number, duration: number, ease = 'power3.out') => gsap.to(state.current, { yaw, pitch: Math.max(-TILT, Math.min(TILT, pitch)), duration: calm() ? 0 : duration, ease, onUpdate: schedule, onComplete: schedule, overwrite: 'auto' });
  const turnDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!engine.current || !event.isPrimary || event.button !== 0 || flight.current) return;
    event.stopPropagation();
    gsap.killTweensOf(state.current);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: state.current.yaw, pitch: state.current.pitch, speed: 0, time: performance.now() };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.setAttribute('data-turning', '');
  };
  const turnMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from || from.id !== event.pointerId) return;
    event.stopPropagation();
    const reach = Math.min(460, event.currentTarget.clientWidth), before = state.current.yaw, now = performance.now();
    const yaw = from.yaw + (event.clientX - from.x) / reach * 200;
    // A finger moving up or down is scrolling the page, so only a mouse or pen tilts the canvas.
    const pitch = event.pointerType === 'touch' ? from.pitch : from.pitch + (event.clientY - from.y) / reach * 60;
    from.speed = from.speed * .6 + (yaw - before) / Math.max(1, now - from.time) * .4; from.time = now;
    state.current.yaw = yaw; state.current.pitch = Math.max(-TILT, Math.min(TILT, pitch));
    schedule();
  };
  const turnUp = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from || from.id !== event.pointerId) return;
    event.stopPropagation();
    drag.current = null; event.currentTarget.removeAttribute('data-turning');
    const speed = performance.now() - from.time < 90 ? Math.max(-1.4, Math.min(1.4, from.speed)) : 0;
    spin(state.current.yaw + speed * 260, state.current.pitch * .35, Math.abs(speed) > .05 ? 1.5 : .6);
  };
  const turnKeys = (event: KeyboardEvent) => {
    const step = ({ ArrowLeft: -30, ArrowRight: 30 } as Record<string, number>)[event.key];
    if (!step || !engine.current) return;
    event.preventDefault(); event.stopPropagation();
    spin(Math.round((state.current.yaw + step) / 30) * 30, 0, .45);
  };
  const railKeys = (event: KeyboardEvent) => {
    const step = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[event.key];
    if (!step) return;
    event.preventDefault();
    go(Math.round(place()) + step);
  };

  const current = slides[index], last = slides.length - 1;
  return <>
    <div className="gv" ref={region} data-live={live || undefined} role="group" aria-roledescription="carousel" aria-label={`${title} in different rooms`}>
      <div className="gv-track" ref={track} tabIndex={0} aria-label="Rooms. Use the left and right arrow keys to move between them." role="group"
        onScroll={schedule} onKeyDown={railKeys} onPointerDown={railDown} onPointerMove={railMove} onPointerUp={railUp} onPointerCancel={railUp}>
        {slides.map((slide, i) => <div key={slide.id} className="gv-slide" data-kind={slide.kind} data-room={slide.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}: ${slide.label}`} aria-hidden={i !== index || undefined}>
          {slide.kind === 'room' ? <>
            {i === 0 && <picture aria-hidden="true"><source type="image/avif" srcSet={roomImage(slide.id, 'avif')} /><img className="gv-room gv-near" src={roomImage(slide.id, 'webp')} alt="" decoding="async" draggable={false} /></picture>}
            {(i === 0 || settled) && <picture><source type="image/avif" srcSet={roomImage(slide.id, 'avif')} /><img className={i ? 'gv-room' : 'gv-room gv-whole'} ref={node => { if (node && !node.style.width) layout(); }} src={roomImage(slide.id, 'webp')} alt="" decoding="async" fetchPriority={i === 0 ? 'high' : 'low'} draggable={false} /></picture>}
            <img className="gv-flat" src={imageUrl} alt={`${title}, ${slide.alt}`} decoding="async" fetchPriority={i === 0 ? 'high' : 'auto'} draggable={false}
              onLoad={i ? undefined : event => { const image = event.currentTarget; if (!image.naturalHeight || engine.current) return; ratio.current = image.naturalWidth / image.naturalHeight; Object.assign(state.current, target()); layout(); }} />
          </> : slide.kind === 'turn' ? <>
            {!live && settled && angleUrl && <img className="gv-still" src={angleUrl} alt={`${title}, seen from an angle`} loading="lazy" decoding="async" draggable={false} />}
            {live && <div className="gv-turn" ref={node => { if (node && !node.style.width) layout(); }} tabIndex={i === index ? 0 : -1} role="application" aria-label={`3D view of ${title}. Drag, or use the left and right arrow keys, to turn it all the way round.`}
              onPointerDown={turnDown} onPointerMove={turnMove} onPointerUp={turnUp} onPointerCancel={turnUp} onKeyDown={turnKeys} />}
          </> : !live && settled && closeupUrl && <img className="gv-still" src={closeupUrl} alt={`${title}, corner and wrapped edge`} loading="lazy" decoding="async" draggable={false} />}
        </div>)}
      </div>
      <div className="gv-foot gp-reveal">
        <button type="button" className="gv-step" aria-label="Previous view" disabled={index === 0} onClick={() => go(index - 1)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <div className="gv-dots">{slides.map((slide, i) => <button key={slide.id} type="button" aria-label={`${slide.label}, ${i + 1} of ${slides.length}`} aria-current={i === index || undefined} onClick={() => go(i)}><i aria-hidden="true" /></button>)}</div>
        <button type="button" className="gv-step" aria-label="Next view" disabled={index === last} onClick={() => go(index + 1)}><ChevronRight size={20} aria-hidden="true" /></button>
        <p aria-live="polite">{current.kind === 'turn' ? (live ? 'Drag to rotate' : 'Canvas profile') : current.kind === 'detail' ? 'Wrapped edge' : ''}</p>
      </div>
    </div>
    <div className="gp-layer" ref={layer} aria-hidden="true" />
  </>;
}
