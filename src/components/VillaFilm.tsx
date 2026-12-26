import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { artworkSources, displayName, findBySlug } from '../catalog/editorial';
import { plainClick } from '../gallery/plainClick';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';
import { canGoOn, FILM, paintingAt, PIXELS, ROOM } from './villaMotion';
import './VillaFilm.css';

/** The canvas that hangs in the villa. */
const ARTWORK = 'pichwai-kamdhenu-cow-lotus-canvas';
/** The width at which the film is as sharp as it can be: one of its pixels for every pixel of the screen. */
const sharpest = () => PIXELS.large / (window.devicePixelRatio || 1);

/** Visitors who asked for less motion or less data see a still picture, and the film only if they start it. */
function wantsStill(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(connection?.saveData);
}

/** The endings of the files to try, best first. AV1 needs a third less data; it is used where a chip plays it, or where the usual format does not play at all. */
async function formats(video: HTMLVideoElement): Promise<string[]> {
  const usual = video.canPlayType('video/mp4; codecs="avc1.640028"') !== '';
  const light = await navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: { contentType: 'video/mp4; codecs="av01.0.08M.10"', width: 1920, height: 1080, bitrate: 2_200_000, framerate: 24 } }).catch(() => null);
  return light?.supported && (light.powerEfficient || !usual) ? ['-av1', ''] : [''];
}

/**
 * A short silent film between the collections: a drone comes in over the garden of a villa, through the open arch, to a canvas
 * on the wall. Nothing of it is fetched until the visitor comes near, and it only runs while it is on the screen.
 */
export function VillaFilm({ products, onOpen, paused = false }: {
  products: Product[]; onOpen: (product: Product) => void;
  /** Holds still while a product lies over the page. */
  paused?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLImageElement>(null);
  const [widest, setWidest] = useState(sharpest);
  const [still] = useState(wantsStill);
  const [wanted, setWanted] = useState(!still);
  const [film, setFilm] = useState<'waiting' | 'running' | 'resting' | 'broken'>('waiting');
  const wishes = useRef({ wanted, paused }), apply = useRef(() => {});
  const product = findBySlug(products, ARTWORK), shown = Boolean(product);

  /** Puts the unseen canvas exactly over the painting in the film. When someone opens it, the shop lets it fly from there to the wall, and back again. */
  const hang = useCallback(() => {
    const player = video.current, art = canvas.current, view = player?.parentElement;
    if (!player || !art || !view) return;
    const { clientWidth: width, clientHeight: height } = view, unit = height / 1000, [right, down, wide, high] = paintingAt(player.currentSrc ? player.currentTime : still ? ROOM : 0);
    Object.assign(art.style, { left: `${width / 2 + (right - wide / 2) * unit}px`, top: `${height / 2 + (down - high / 2) * unit}px`, width: `${wide * unit}px`, height: `${high * unit}px` });
  }, [still]);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    let seen = false, left: string[] | null = null, asked = false, over = false, patience = 0;
    /** What had arrived when, over the last three seconds: earlier the pictures of the shop were on the same line. */
    let marks: { time: number; there: number }[] = [];
    const put = () => {
      if (!left?.length) return;
      // Phones have fewer pixels across than the large film. A few more than the small one has make no difference to the eye.
      marks = [{ time: performance.now(), there: 0 }];
      player.src = `${FILM}${player.clientWidth * window.devicePixelRatio > PIXELS.small * 1.02 ? 'large' : 'small'}${left[0]}.mp4`;
      run();
    };
    const fetchFilm = async () => {
      if (asked) return;
      asked = true;
      const files = await formats(player);
      if (!over) { left = files; put(); }
    };
    /** On a slow line the film would stop again and again in its first seconds, so it waits behind its first picture until it can go on. Safari does that by itself. */
    const enough = () => {
      if ('webkitSupportsPresentationMode' in player) return true;
      const { buffered, currentTime } = player; let there = 0;
      for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= currentTime + .1) there = buffered.end(i);
      const time = performance.now();
      marks = [...marks.filter(mark => time - mark.time < 3000), { time, there }];
      const speed = Math.max(0, there - marks[0].there) / Math.max(.3, (time - marks[0].time) / 1000);
      // Idle means that it has everything it wants, or, on mobile data, that it only loads on once it is told to play.
      return player.networkState === HTMLMediaElement.NETWORK_IDLE || canGoOn(currentTime, there, speed);
    };
    const run = (late = false) => {
      const go = seen && wishes.current.wanted && !wishes.current.paused, wait = go && !late && !enough();
      if (!wait) { window.clearTimeout(patience); patience = 0; }
      if (!go) { player.pause(); return; }
      void fetchFilm();
      if (!left?.length || !player.paused) return;
      if (wait) { patience ||= window.setTimeout(() => run(true), 12000); return; }
      // A phone in low power mode does not start films by itself. The button then does.
      const idle = player.networkState === HTMLMediaElement.NETWORK_IDLE;
      player.play().then(() => { if (idle && !late) stuck(); }).catch(error => { if ((error as Error).name === 'NotAllowedError') setWanted(false); });
    };
    const more = () => run(), stuck = () => { if (!enough()) player.pause(); };
    const failed = () => { left?.shift(); if (left?.length) put(); else if (left) setFilm('broken'); };
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && wishes.current.wanted) void fetchFilm(); }, { rootMargin: '150% 0px' });
    // It starts when a good part of it is in view, so nobody misses the flight, and goes on until it has left the screen.
    const onScreen = new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio >= .4 || (seen && entry.isIntersecting); run(); }, { threshold: [0, .4] });
    // Back from another app or tab: phones have paused it meanwhile.
    const back = () => { if (!document.hidden) run(); };
    const resized = () => { setWidest(sharpest()); hang(); };
    near.observe(player); onScreen.observe(player);
    player.addEventListener('error', failed); player.addEventListener('waiting', stuck);
    for (const name of ['progress', 'suspend', 'canplaythrough']) player.addEventListener(name, more);
    document.addEventListener('visibilitychange', back); window.addEventListener('resize', resized);
    apply.current = run;
    return () => {
      over = true; apply.current = () => {};
      near.disconnect(); onScreen.disconnect();
      window.clearTimeout(patience);
      player.removeEventListener('error', failed); player.removeEventListener('waiting', stuck);
      for (const name of ['progress', 'suspend', 'canplaythrough']) player.removeEventListener(name, more);
      document.removeEventListener('visibilitychange', back); window.removeEventListener('resize', resized);
      // Lets go of the connection and the decoder at once, instead of whenever the browser tidies up.
      player.pause(); player.removeAttribute('src'); player.load();
    };
  }, [shown, hang]);
  useEffect(() => { wishes.current = { wanted, paused }; apply.current(); }, [wanted, paused]);

  if (!product) return null;
  const href = productPath(product), picture = (size: keyof typeof PIXELS, type: string) => `${FILM}${size}-${still ? 'room' : 'first'}.${type}`, both = (type: string) => `${picture('small', type)} ${PIXELS.small}w, ${picture('large', type)} ${PIXELS.large}w`;
  const sizes = `(max-width: 767px) 100vw, min(1360px, ${Math.round(widest)}px)`;
  const open = (event: MouseEvent) => { if (plainClick(event)) { event.preventDefault(); onOpen(product); } };
  return <section className="vf" aria-labelledby="vf-heading" data-film-state={film} style={{ '--sharpest': widest + 'px' } as CSSProperties}>
    <figure onPointerDownCapture={hang} onClickCapture={hang}>
      <a className="vf-window" href={href} onClick={open} aria-label={'View ' + displayName(product)} tabIndex={-1}>
        <img className="vf-canvas" ref={canvas} src={product.imageUrl} srcSet={artworkSources(product.imageUrl, product.canvasFamily)} sizes="240px" alt="" loading="lazy" decoding="async" />
        <picture>
          <source type="image/avif" srcSet={both('avif')} sizes={sizes} />
          <img src={picture('large', 'webp')} srcSet={both('webp')} sizes={sizes} alt="" loading="lazy" decoding="async" width={1920} height={1080} />
        </picture>
        <video ref={video} muted loop playsInline preload="auto" disablePictureInPicture disableRemotePlayback tabIndex={-1}
          onPlaying={() => setFilm('running')} onPause={() => { hang(); setFilm(state => state === 'running' ? 'resting' : state); }} />
      </a>
      <figcaption className="vf-label">
        <h2 id="vf-heading">{displayName(product)}</h2>
        <p>36 × 36 inches, white box frame</p>
        <a href={href} onClick={open}>View this canvas <ArrowRight size={16} aria-hidden="true" /></a>
        {film !== 'broken' && <button type="button" onClick={() => setWanted(value => !value)} aria-label={wanted ? 'Pause the film' : 'Play the film'}>
          {wanted ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
        </button>}
      </figcaption>
    </figure>
  </section>;
}
