import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import './OpeningFilm.css';

/**
 * The film plays every time the home page is entered: a first visit, a reload, a return from another page. Nothing is
 * remembered between visits. Only a visitor who has asked their device for reduced motion goes straight to the page.
 */
export function filmWanted(): boolean {
  try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; }
}

/** The longest a visitor waits for the pictures before the page is shown without the film. They are preloaded with the page. */
const PATIENCE = 3200;
/** Every picture the film uses, so they can be fetched before it starts. */
export const FILM_PICTURES = ['/assets/intro/box-paper.webp', '/assets/intro/box-lining.webp'];
const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'Escape']);

interface OpeningFilmProps {
  imageUrl: string;
  /** The hero underneath. Its canvas is where the film's canvas comes to rest. */
  hero: () => HTMLElement | null;
  onDone: () => void;
}

/**
 * The opening film: a box stands in an unfocused room, its lid swings open, the canvas comes out towards the viewer, the
 * room comes into focus behind it, and the canvas settles on its nail. The finished home page is underneath from the start.
 * The box and canvas are plain CSS 3D in one shared space, and only transforms and opacity change while it runs.
 */
export function OpeningFilm({ imageUrl, hero, onDone }: OpeningFilmProps) {
  const film = useRef<HTMLDivElement>(null), done = useRef(onDone);
  done.current = onDone;

  useLayoutEffect(() => {
    const root = film.current!, page = document.documentElement, part = (name: string) => root.querySelector<HTMLElement>('.film-' + name)!;
    const box = part('box'), lid = part('lid'), art = part('art'), shade = part('shade'), glare = part('glare'), floor = part('floor');
    page.setAttribute('data-film', 'on');
    const uncover = () => (window as unknown as { __bbCoverOff?: () => void }).__bbCoverOff?.();
    const mountedAt = performance.now();
    let timeline: gsap.core.Timeline | null = null, over = false, cap = 0, frame = 0;

    const finish = () => {
      if (over) return;
      over = true;
      window.clearTimeout(cap);
      cancelAnimationFrame(frame);
      timeline?.kill();
      page.removeAttribute('data-film');
      uncover();
      done.current();
    };
    /** Leaves the film early: the finished page is already there, so it only has to be uncovered. */
    const skip = () => {
      if (over || root.hasAttribute('data-leaving')) return;
      root.setAttribute('data-leaving', '');
      page.setAttribute('data-film', 'ending');
      cancelAnimationFrame(frame);
      timeline?.pause();
      uncover();
      gsap.to(root, { opacity: 0, duration: .28, ease: 'power1.out', onComplete: finish });
    };

    /** The hero's canvas, on the whole screen pixels it is painted on, so the hand-over cannot be seen. */
    const landing = () => {
      const rect = hero()?.querySelector<HTMLElement>('.intro-art')?.getBoundingClientRect(), dots = window.devicePixelRatio || 1, snap = (value: number) => Math.round(value * dots) / dots;
      return rect && { left: snap(rect.left), top: snap(rect.top), width: snap(rect.right) - snap(rect.left), height: snap(rect.bottom) - snap(rect.top) };
    };

    const play = () => {
      const target = landing();
      if (root.hasAttribute('data-leaving')) return;
      if (over || timeline || !target?.width) { if (!timeline) finish(); return; }
      root.setAttribute('data-playing', '');
      cap = window.setTimeout(skip, 5200); // whatever happens, the page is there within a few seconds
      const W = window.innerWidth, H = window.innerHeight, wide = W > H;
      // The canvas as it lies in the box, and how much larger that is than on the wall.
      const height = Math.min(H * (wide ? .54 : .44), (W * (wide ? .3 : .6)) / (target.width / target.height)), scale = height / target.height, width = target.width * scale;
      const rim = Math.max(7, width * .028), boxW = width + rim * 2 + width * .07, boxH = height + rim * 2 + width * .07, depth = Math.max(34, width * .2);
      const centre = { x: W / 2, y: H * (wide ? .49 : .47) };
      const set = (element: HTMLElement, values: Record<string, number>) => Object.entries(values).forEach(([key, value]) => element.style.setProperty('--' + key, value.toFixed(2) + 'px'));
      set(root, { w: boxW, h: boxH, d: depth, rim, 'art-w': target.width, 'art-h': target.height });
      part('stage').style.perspective = Math.round(Math.max(W, H) * (wide ? 1.25 : 1.5)) + 'px';
      part('stage').style.perspectiveOrigin = centre.x + 'px ' + centre.y + 'px';
      Object.assign(art.style, { left: target.left + 'px', top: target.top + 'px' });
      Object.assign(box.style, { left: centre.x - boxW / 2 + 'px', top: centre.y - boxH / 2 + 'px' });
      Object.assign(floor.style, { left: centre.x + 'px', top: centre.y + boxH / 2 + width * .035 + 'px' });

      const rest = hero()?.querySelector('.ia-rest');
      if (rest) part('cast').style.boxShadow = getComputedStyle(rest).boxShadow;

      const offX = centre.x - (target.left + target.width / 2), offY = centre.y - (target.top + target.height / 2);
      // Where the canvas rests in the tray, measured along the box's own depth.
      const bed = -depth * .22;
      const b = { y: 26, z: -90, turn: -34, tip: 7, lid: 0 };
      const c = { x: offX, y: offY + 26, z: -90, turn: -34, tip: 7, roll: 0, out: bed, scale, light: .62 };
      const draw = () => {
        box.style.transform = `translate3d(0,${b.y}px,${b.z}px) rotateX(${b.tip}deg) rotateY(${b.turn}deg)`;
        lid.style.transform = `translateZ(calc(var(--d) / 2)) rotateY(${b.lid}deg)`;
        art.style.transform = `translate3d(${c.x}px,${c.y}px,${c.z}px) rotateX(${c.tip}deg) rotateY(${c.turn}deg) rotateZ(${c.roll}deg) translateZ(${c.out}px) scale3d(${c.scale},${c.scale},${c.scale})`;
        shade.style.opacity = String(c.light);
      };
      draw();
      uncover();
      const leave = Math.max(width * .62, depth * 1.6);
      timeline = gsap.timeline({ paused: true, onUpdate: draw, onComplete: finish, defaults: { ease: 'sine.inOut' } })
        // 0 to 0.6 s: the box, and one pass of light across its paper.
        .set(art, { visibility: 'visible' }, .45) // until then it is shut in
        .to([b, c], { turn: -21, tip: 4, duration: 1.3, ease: 'power2.out' }, 0)
        .to(b, { y: 0, z: 0, duration: 1.3, ease: 'power2.out' }, 0)
        .to(c, { y: offY, z: 0, duration: 1.3, ease: 'power2.out' }, 0)
        .fromTo(glare, { xPercent: -130 }, { xPercent: 130, duration: .85, ease: 'sine.inOut' }, .08)
        // 0.55 to 1.4 s: the lid swings on its spine and light falls on the canvas.
        .to(b, { lid: -136, duration: .85, ease: 'power2.inOut' }, .52)
        .to(c, { light: 0, duration: .55 }, .72)
        // Straight out of the tray first, so nothing touches; it only starts to turn once it is clear.
        .to(c, { out: leave, duration: .85, ease: 'power2.inOut' }, .98)
        .to(c, { turn: 34, tip: -7, roll: -2, duration: .8, ease: 'power1.inOut' }, 1.3)
        .to(c, { y: offY - H * .035, duration: .8, ease: 'sine.out' }, 1.3)
        // 1.4 s on: the empty box sinks away, the wall comes into focus, then the furniture and its light.
        .to(b, { y: H * .9, z: -260, turn: -44, tip: 16, duration: .95, ease: 'power2.in' }, 1.3)
        .to(floor, { opacity: 0, duration: .5 }, 1.35)
        .set(box, { visibility: 'hidden' }, 2.26)
        .to(part('soft'), { opacity: 0, duration: .75 }, 1.42)
        .to(part('bare'), { opacity: 0, duration: .85 }, 1.86)
        // 2.1 to 3.1 s: across to the wall, square to it, and home.
        .to(c, { x: 0, y: 0, scale: 1, duration: 1.04, ease: 'power3.inOut' }, 2.06)
        .to(c, { turn: 0, tip: 0, roll: 0, duration: .98, ease: 'power2.inOut' }, 2.1)
        .to(c, { out: 0, duration: 1.02, ease: 'power2.inOut' }, 2.1)
        .to(part('cast'), { opacity: 1, duration: .9, ease: 'power2.in' }, 2.2)
        // 3 s: the page arrives around it.
        .call(() => page.setAttribute('data-film', 'ending'), undefined, 3)
        .to(part('top'), { opacity: 0, duration: .4 }, 3.05)
        .to({}, { duration: .1 }, 3.5);

      // Keep wall-clock time local to the opening. GSAP's default lag smoothing
      // otherwise adds the time spent on long frames back to the visitor's wait.
      const began = performance.now(), duration = timeline.duration();
      const budget = Math.min(duration * 1000, 3900 - (began - mountedAt));
      if (budget < 2200) { finish(); return; }
      const tick = (now: number) => {
        if (over || !timeline || root.hasAttribute('data-leaving')) return;
        timeline.time(duration * Math.max(0, Math.min(1, (now - began) / budget)), false);
        if (!over) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    // decode() can settle before a lazy or not-yet-requested picture has loaded in some browsers, so wait for load too.
    const loaded = (image: HTMLImageElement) => (image.complete && image.naturalWidth ? Promise.resolve() : new Promise<void>(resolve => { image.addEventListener('load', () => resolve(), { once: true }); image.addEventListener('error', () => resolve(), { once: true }); })).then(() => image.decode?.().catch(() => {}));
    const pictures = [...root.querySelectorAll('img'), ...(hero()?.querySelectorAll('img') ?? [])].map(loaded);
    const sheets = FILM_PICTURES.map(src => { const image = new Image(); image.src = src; return loaded(image); });
    // The box lettering can use the CSS fallback while the remote font loads.
    const font = document.fonts?.load('600 20px "Cormorant Garamond"').catch(() => {});
    const ready = Promise.all([...pictures, ...sheets, Promise.race([font, new Promise(resolve => window.setTimeout(resolve, 150))])]);
    const late = window.setTimeout(finish, PATIENCE);
    void ready.then(() => { window.clearTimeout(late); if (!over) requestAnimationFrame(play); });

    const key = (event: KeyboardEvent) => { if (SCROLL_KEYS.has(event.key) && !(event.target instanceof HTMLButtonElement && event.key === ' ')) skip(); };
    // A deliberate swipe skips. A touch that barely moves does not, and neither does a phone's address bar sliding away,
    // which resizes the window in Chrome and Samsung Internet: only a real change of width (a turn of the phone) does.
    let touchY = 0;
    const touchStart = (event: TouchEvent) => { touchY = event.touches[0]?.clientY ?? 0; };
    const touchMove = (event: TouchEvent) => { if (Math.abs((event.touches[0]?.clientY ?? touchY) - touchY) > 36) skip(); };
    const width = window.innerWidth;
    const resize = () => { if (Math.abs(window.innerWidth - width) > 40) skip(); };
    const wheel = (event: WheelEvent) => { if (Math.abs(event.deltaY) > 4) skip(); };
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: true });
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', key);
    const button = root.querySelector('button')!;
    button.addEventListener('click', skip);
    return () => {
      over = true;
      window.clearTimeout(late); window.clearTimeout(cap); cancelAnimationFrame(frame);
      timeline?.kill(); gsap.killTweensOf(root);
      page.removeAttribute('data-film');
      window.removeEventListener('wheel', wheel); window.removeEventListener('touchstart', touchStart); window.removeEventListener('touchmove', touchMove); window.removeEventListener('resize', resize); window.removeEventListener('keydown', key);
    };
  }, []);

  const art = { '--art': `url(${imageUrl})` } as React.CSSProperties;
  return createPortal(<div className="film" ref={film} role="region" aria-label="Opening animation">
    <div className="film-scene" aria-hidden="true">
      <div className="film-top"><picture><source media="(min-width:701px)" srcSet="/assets/intro/wall-centered.webp" /><img src="/assets/intro/wall.webp" alt="" /></picture></div>
      <picture className="film-soft"><source media="(min-width:701px)" srcSet="/assets/intro/wall-centered-soft.webp" /><img src="/assets/intro/wall-soft.webp" alt="" /></picture>
      <div className="film-bare" />
      <i className="film-floor" />
      <div className="film-stage">
        <div className="film-box">
          <i className="film-bed" /><i className="film-in film-in-l" /><i className="film-in film-in-r" /><i className="film-in film-in-t" /><i className="film-in film-in-b" />
          <i className="film-out film-out-l" /><i className="film-out film-out-r" /><i className="film-out film-out-t" /><i className="film-out film-out-b" /><i className="film-rim" />
          <div className="film-lid"><i className="film-lid-in" /><i className="film-lid-edge" /><i className="film-lid-top" /><div className="film-lid-out"><span>BAGABAY</span><i className="film-glare" /></div></div>
        </div>
        <div className="film-art intro-art" style={art}>
          <i className="film-cast ia-rest" /><i className="ia-edge ia-l" /><i className="ia-edge ia-r" /><i className="ia-edge ia-t" /><i className="ia-edge ia-b" />
          <span className="ia-face"><img src={imageUrl} alt="" /><i className="film-shade" /></span>
        </div>
      </div>
    </div>
    <button type="button" className="film-skip">Skip</button>
  </div>, document.body);
}
