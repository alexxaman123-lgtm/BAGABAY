import type { Region } from './flight';

type Start = Region & { yaw: number };
export interface CanvasOrigin {
  element: HTMLElement; image: HTMLImageElement;
  /** Where it was when it was clicked, for when that page is already gone. */
  start: Start | null;
  keyboard: boolean;
}
let last: { origin: CanvasOrigin; time: number } | null = null;

const ARTWORK = 'a, button';
const isArtwork = (image: HTMLImageElement) => /\/assets\/(designs|canvas-3q)\/|\/uploads\/|\/media\//.test(image.currentSrc || image.src);

function artworkImage(target: EventTarget | null): HTMLImageElement | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest(ARTWORK);
  if (!control) return null;
  // A title link belongs to the canvas it captions.
  const image = control.querySelector('img') ?? (control.closest('h3, figcaption') ? control.closest('article, figure')?.querySelector('img') : null);
  return image && isArtwork(image) ? image : null;
}

/** Remembers which canvas was just activated, so components never need to know about the transition. */
export function trackArtworkClicks(onIntent: (src: string) => void): () => void {
  const click = (event: MouseEvent) => {
    const image = artworkImage(event.target);
    last = image ? { origin: { image, element: image.closest<HTMLElement>('.wc, .bb-wrapped-canvas, .intro-art') ?? image, start: measure(image), keyboard: event.detail === 0 }, time: performance.now() } : null;
  };
  const intent = (event: Event) => { const image = artworkImage(event.target); if (image) onIntent(image.currentSrc || image.src); };
  document.addEventListener('click', click, true);
  document.addEventListener('pointerover', intent, { passive: true });
  document.addEventListener('pointerdown', intent, { passive: true });
  document.addEventListener('focusin', intent);
  return () => {
    document.removeEventListener('click', click, true);
    document.removeEventListener('pointerover', intent);
    document.removeEventListener('pointerdown', intent);
    document.removeEventListener('focusin', intent);
  };
}

export function takeOrigin(): CanvasOrigin | null {
  const origin = last && performance.now() - last.time < 800 ? last.origin : null;
  last = null;
  return origin;
}

/** Where the canvas is right now, and roughly how far it is turned. Null once it has left the screen. */
export const measureOrigin = ({ image }: CanvasOrigin) => measure(image);
function measure(image: HTMLImageElement): Start | null {
  if (!image.isConnected || image.closest('[data-returning]')) return null;
  const box = image.getBoundingClientRect();
  if (box.width < 8 || box.right < 20 || box.left > innerWidth - 20 || box.bottom < 60 || box.top > innerHeight - 20) return null;
  // The small mockups in search and wishlist already show a turned canvas with space around it.
  if (/\/canvas-3q\//.test(image.src)) return { left: box.left + box.width * .12, top: box.top + box.height * .12, width: box.width * .76, height: box.height * .76, yaw: 30 };
  const ratio = image.naturalWidth / image.naturalHeight || 1;
  // A contained image is letterboxed inside its element; a turned canvas is narrower than its picture.
  const fitted = box.width / box.height > ratio * 1.02 ? { width: box.height * ratio, height: box.height } : { width: box.width, height: box.height };
  const centreX = box.left + box.width / 2, centreY = box.top + box.height / 2;
  const turned = Math.acos(Math.max(.35, Math.min(1, fitted.width / fitted.height / ratio))) * 180 / Math.PI;
  return { left: centreX - fitted.width / 2, top: centreY - fitted.height / 2, ...fitted, yaw: turned < 6 ? 0 : turned * (centreX >= innerWidth / 2 ? 1 : -1) };
}
