// Builds public/assets/wall-tile.webp: the plaster of the hero photograph, made into a seamless tile so the same real wall
// runs behind every page. Lighting is flattened (the photo is divided by a heavy blur of itself), then the tile is blended
// with a half-offset copy of itself so its edges meet without a seam.
// Usage: node tools/build-wall-tile.mjs   (needs `sharp`, which is not a project dependency)
import sharp from 'sharp';

const [source = 'public/assets/intro/wall-centered.webp', out = 'public/assets/wall-tile.webp'] = process.argv.slice(2);
const S = 540, X = 20, Y = 20;
/** The colour of the hero wall around the canvas, so the tile continues it, and how strongly the plaster grain shows. */
const TONE = [229, 220, 205], GRAIN = 1.2; // a patch of bare wall above the console table, left of the books
const raw = async (pipe) => { const { data } = await pipe.removeAlpha().raw().toBuffer({ resolveWithObject: true }); return data; };
const patch = sharp(source).extract({ left: X, top: Y, width: S, height: S });
const [orig, soft] = await Promise.all([raw(patch.clone()), raw(patch.clone().blur(36))]);
const n = S * S, mean = [0, 1, 2].map(c => { let s = 0; for (let i = 0; i < n; i++) s += orig[i * 3 + c]; return s / n; });
const flat = new Float32Array(n * 3);
for (let i = 0; i < n * 3; i++) flat[i] = orig[i] / Math.max(1, soft[i]) * mean[i % 3];
const smooth = t => t * t * (3 - 2 * t);
const tile = Buffer.alloc(n * 3);
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  // m is 1 in the middle and 0 at every edge; the offset copy has its seam in the middle, where it is not used.
  const m = smooth(Math.min(1, Math.min(x, S - 1 - x, y, S - 1 - y) / (S * .25)));
  const boost = 1 / Math.hypot(m, 1 - m); // mixing two patches flattens the grain; restore its strength
  const a = (y * S + x) * 3, b = (((y + S / 2) % S) * S + (x + S / 2) % S) * 3;
  for (let c = 0; c < 3; c++) {
    const v = TONE[c] + ((flat[a + c] - mean[c]) * m + (flat[b + c] - mean[c]) * (1 - m)) * boost * GRAIN;
    tile[a + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
}
await sharp(tile, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 88, effort: 6 }).toFile(out);
console.log(out, 'tone', TONE.join(', '));
