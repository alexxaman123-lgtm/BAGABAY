import type Lenis from 'lenis';

/**
 * The one place that puts the page at a position during navigation. Wheel smoothing (Lenis) hands over for the jump, so it
 * never carries the old page's momentum or length into the new one, and nothing is animated on the way.
 */
let smooth: Lenis | null = null;
export function setSmoothing(lenis: Lenis | null) { smooth = lenis; }

/** Ends a wheel glide where it is, so a page that something is about to open over holds perfectly still beneath it. */
export function holdStill(): void { smooth?.scrollTo(window.scrollY, { immediate: true, force: true }); }

/** Wheel smoothing rests while something lies over the page, so that page cannot be moved from above it. */
export function pauseSmoothing(paused: boolean): void { if (paused) smooth?.stop(); else smooth?.start(); }

export type ScrollPlace = { y: number } | { target: string };
/** Space kept above a section for the header. */
export const HEADER_SPACE = 84;

function placeOf(place: ScrollPlace): number {
  if ('y' in place) return place.y;
  const element = document.querySelector(place.target);
  return element ? Math.max(0, element.getBoundingClientRect().top + window.scrollY - HEADER_SPACE) : 0;
}

let waiting: (() => void) | null = null;

/** Call before the browser paints the new page. Pages whose text is still on its way are placed the moment they are tall enough. */
export function jumpTo(place: ScrollPlace): void {
  waiting?.();
  const go = () => {
    const y = placeOf(place);
    if (smooth) { smooth.resize(); smooth.scrollTo(y, { immediate: true, force: true }); }
    window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    return Math.abs(window.scrollY - y) < 2;
  };
  if (go() || ('y' in place && place.y === 0)) return;
  const observer = new ResizeObserver(() => { if (go()) stop(); });
  const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
  const stop = () => { observer.disconnect(); inputs.forEach(name => window.removeEventListener(name, stop)); waiting = null; };
  waiting = stop;
  observer.observe(document.body);
  inputs.forEach(name => window.addEventListener(name, stop, { passive: true }));
}

/** True while a page is being put back where the visitor left it, so it appears finished instead of replaying its entrances. */
let returning = false;
export const isReturning = () => returning;
export function markReturning(value: boolean) { returning = value; }
