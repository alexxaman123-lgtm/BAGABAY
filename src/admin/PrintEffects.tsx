import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { displayName } from '../catalog/editorial';
import { ArtworkImage } from '../components/ArtworkImage';
import type { Product } from '../types/commerce';

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const glyphs = ' .:;+=x%#@';
type Cell = { x: number; y: number; ink: string; noise: number; glyph: string };

/** Sample once per image/size. The two effects share the same light map and a cached resting frame. */
function print(canvas: HTMLCanvasElement, source: HTMLImageElement, ascii: boolean) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(w * .8 / source.naturalWidth, h * .86 / source.naturalHeight);
  const width = source.naturalWidth * scale, height = source.naturalHeight * scale;
  const step = Math.max(ascii ? 3.6 : 2.5, Math.max(width, height) / (ascii ? 108 : 164));
  const dy = ascii ? step * 1.52 : step;
  const tiny = document.createElement('canvas');
  const cols = tiny.width = Math.max(1, Math.round(width / step));
  const rows = tiny.height = Math.max(1, Math.round(height / dy));
  const sampler = tiny.getContext('2d', { willReadFrequently: true })!;
  sampler.drawImage(source, 0, 0, cols, rows);
  const pixels = sampler.getImageData(0, 0, cols, rows).data;
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(w * density);
  canvas.height = Math.round(h * density);
  const still = document.createElement('canvas');
  still.width = canvas.width;
  still.height = canvas.height;
  const pen = still.getContext('2d')!;
  pen.scale(density, density);
  ctx.scale(density, density);
  pen.font = ctx.font = 'bold ' + (step * 1.62) + 'px monospace';
  pen.textBaseline = ctx.textBaseline = 'top';
  const cells: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = (row * cols + col) * 4, r = pixels[i], g = pixels[i+1], b = pixels[i+2];
      if (pixels[i+3] < 64) continue;
      const lum = (.2126 * r + .7152 * g + .0722 * b) / 255;
      if (!ascii && lum * .84 + .1 < (bayer[(row % 4) * 4 + col % 4] + .5) / 16) continue;
      const x = (w - width) / 2 + col * step, y = (h - height) / 2 + row * dy;
      const ink = 'rgb(' + (r * .86 + 58) + ',' + (g * .86 + 50) + ',' + (b * .78 + 82) + ')';
      const glyph = glyphs[Math.round(Math.sqrt(lum) * (glyphs.length - 1))];
      const noise = ((col * 173 + row * 73 + row * col * 17) % 997) / 997;
      cells.push({ x, y, ink, noise, glyph });
      pen.fillStyle = ink;
      if (ascii) pen.fillText(glyph, x, y);
      else pen.fillRect(x, y, step * .85, step * .85);
    }
  }
  return (t: number, atX: number, atY: number) => {
    ctx.clearRect(0, 0, w, h);
    if (t >= 1) { ctx.drawImage(still, 0, 0, w, h); return; }
    const pulse = Math.sin(Math.PI * t) ** 2;
    const extent = Math.hypot(Math.abs(atX - w / 2) + width / 2, Math.abs(atY - h / 2) + height / 2);
    for (const cell of cells) {
      const { x, y, noise, ink } = cell;
      const dx = x - atX, dy = y - atY, length = Math.hypot(dx, dy);
      if (ascii) {
        const band = Math.abs(length - t * (extent + 52));
        const lit = band < 52;
        ctx.fillStyle = lit ? '#bbfff5' : ink;
        ctx.fillText(lit ? glyphs[Math.floor(noise * 90 + t * 60) % glyphs.length] : cell.glyph, x, y);
      } else {
        const distance = pulse * Math.min(w, h) * (.07 + .76 * noise ** 2);
        const angle = Math.atan2(dy, dx) + (.5 - noise) * pulse * 1.6;
        ctx.fillStyle = ink;
        ctx.fillRect(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance + pulse * noise * 18, step * .85, step * .85);
      }
    }
  };
}

export function PrintEffects({ product, mode }: { product: Product; mode: 'ascii' | 'dither' }) {
  const canvas = useRef<HTMLCanvasElement>(null), replay = useRef<(x?: number, y?: number) => void>(null);
  const [failed, fail] = useState(false), [calm, setCalm] = useState(false);
  const ascii = mode === 'ascii';
  useEffect(() => {
    const el = canvas.current!;
    const source = new Image(), reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, draw: ReturnType<typeof print> | undefined, visible = true, ready = false;
    const rest = () => { cancelAnimationFrame(frame); draw?.(1, 0, 0); };
    const play = (x = el.clientWidth / 2, y = el.clientHeight / 2) => {
      if (!draw || reduced.matches || !visible) return;
      cancelAnimationFrame(frame);
      const start = performance.now();
      let last = -100;
      const tick = (now: number) => {
        const t = Math.max(0, (now - start) / (ascii ? 1700 : 1300));
        if (t < 1) frame = requestAnimationFrame(tick);
        if (now - last < 30 && t < 1) return;
        last = now;
        draw?.(t, x, y);
      };
      frame = requestAnimationFrame(tick);
    };
    let width = 0, height = 0;
    const size = () => {
      if (!ready || !el.clientWidth || !el.clientHeight) return;
      if (el.clientWidth === width && el.clientHeight === height) return;
      width = el.clientWidth;
      height = el.clientHeight;
      try { draw = print(el, source, ascii); rest(); } catch { fail(true); }
    };
    const resize = new ResizeObserver(size);
    const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) rest(); });
    const settings = () => { setCalm(reduced.matches); rest(); };
    settings();
    replay.current = play;
    reduced.addEventListener('change', settings);
    view.observe(el);
    resize.observe(el);
    source.crossOrigin = 'anonymous';
    source.referrerPolicy = 'no-referrer';
    source.onload = () => { ready = true; size(); play(); };
    source.onerror = () => fail(true);
    source.src = product.imageUrl;
    return () => {
      source.onload = source.onerror = null;
      replay.current = null;
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
      reduced.removeEventListener('change', settings);
    };
  }, [ascii, product.imageUrl]);

  const label = ascii ? 'ASCII scan' : 'Dither explosion';
  return <>
    <div className="studio-stage studio-pixels">
      {failed ? <ArtworkImage src={product.imageUrl} alt={displayName(product)} loading="eager" className="studio-fallback" />
        : <button type="button" disabled={calm} aria-label={label + ' for ' + displayName(product)}
          onClick={event => {
            const box = event.currentTarget.getBoundingClientRect();
            if (event.detail) replay.current?.(event.clientX - box.left, event.clientY - box.top);
            else replay.current?.();
          }}><canvas ref={canvas} /></button>}
    </div>
    <div className="studio-controls">
      {failed ? <span role="status">This image cannot be sampled. Try an uploaded artwork.</span>
        : calm ? <span>{label} · Still preview</span> : <>
          <span>{ascii ? 'Tap the print to send a wave through the characters.' : 'Tap anywhere to scatter the dots from that point.'}</span>
          <button type="button" className="adm-button" onClick={() => replay.current?.()}><RotateCcw size={15}/>Replay</button>
        </>}
    </div>
  </>;
}
