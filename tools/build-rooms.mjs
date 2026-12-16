// Builds the empty-wall room plates used by the product gallery and the homepage parallax.
// The source photographs already had an artwork printed into them; this removes it and rebuilds the bare wall from
// the plaster around it, so one live canvas can hang there at true scale. Artwork files are never touched.
// Run: npm i --no-save sharp && node tools/build-rooms.mjs
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const OUT = 'public/assets/rooms/';
const images = 'src/assets/images/', mockups = 'public/assets/mockups/';
/** `art`: the printed artwork and its shadow, as fractions of the photograph. `wall`: a clean piece of the same wall. */
const ROOMS = {
  courtyard: { from: images + 'hero_room_kashi_1796461037494.jpg', art: [.366, .165, .727, .625], wall: [.335, .08, .70, .155] },
  linen: { from: mockups + 'mahadev-dhyana-stretched-canvas-room1.webp', art: [.385, .095, .672, .60], wall: [.18, .12, .37, .50] },
  oak: { from: mockups + 'mahadev-dhyana-stretched-canvas-room2.webp', art: [.36, .10, .645, .60], wall: [.20, .12, .35, .42] },
  stillness: { from: images + 'mid_room_buddha_1796461042009.jpg', art: [.328, .07, .688, .692], wall: [.17, .15, .32, .60] },
  slate: { from: images + 'hero_room_horses_1796461034492.jpg', art: [.308, .13, .70, .606], wall: [.72, .12, .86, .38], grain: 2.5 },
  garden: { from: images + 'hero_room_shiva_1796461036477.jpg', art: [.385, .115, .632, .722], wall: [.28, .20, .38, .62], grain: 2.5 },
};
const FEATHER = 14;

async function plate(name, { from, art, wall, grain = 9 }) {
  const { data, info } = await sharp(from).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info, out = Buffer.from(data);
  const [x0, y0, x1, y1] = art.map((f, i) => Math.round(f * (i % 2 ? H : W))), w = x1 - x0, h = y1 - y0;
  const at = (x, y, c) => data[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 3 + c];
  // Colour of the wall just outside each side of the hole, averaged so plaster texture does not streak across it.
  const strip = (n, sample) => { const raw = Array.from({ length: n }, (_, i) => [0, 1, 2].map(c => { let s = 0; for (let k = 1; k <= 10; k++) s += sample(i, k, c); return s / 10; }));
    const r = Math.round(n * .13) + 4; return raw.map((_, i) => [0, 1, 2].map(c => { let s = 0, m = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += raw[j][c]; m++; } return s / m; })); };
  const top = strip(w, (i, k, c) => at(x0 + i, y0 - k, c)), bottom = strip(w, (i, k, c) => at(x0 + i, y1 + k, c));
  const left = strip(h, (i, k, c) => at(x0 - k, y0 + i, c)), right = strip(h, (i, k, c) => at(x1 + k, y0 + i, c));
  const corner = (a, b) => [0, 1, 2].map(c => (a[c] + b[c]) / 2);
  const tl = corner(top[0], left[0]), tr = corner(top[w - 1], right[0]), bl = corner(bottom[0], left[h - 1]), br = corner(bottom[w - 1], right[h - 1]);
  // Plaster texture: the fine detail of a clean piece of the same wall, mirrored to cover the hole.
  const [gx0, gy0, gx1, gy1] = wall.map((f, i) => Math.round(f * (i % 2 ? H : W))), gw = gx1 - gx0, gh = gy1 - gy0;
  const patch = await sharp(from).removeAlpha().extract({ left: gx0, top: gy0, width: gw, height: gh }).raw().toBuffer();
  const soft = await sharp(from).removeAlpha().extract({ left: gx0, top: gy0, width: gw, height: gh }).blur(grain).raw().toBuffer();
  const fold = (i, n) => { const m = i % (2 * n); return m < n ? m : 2 * n - 1 - m; };
  for (let j = -FEATHER; j < h + FEATHER; j++) for (let i = -FEATHER; i < w + FEATHER; i++) {
    const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const ii = Math.min(w - 1, Math.max(0, i)), jj = Math.min(h - 1, Math.max(0, j)), u = ii / (w - 1), v = jj / (h - 1);
    const edge = Math.max(-i, i - w + 1, -j, j - h + 1, 0), mix = edge ? (1 - edge / FEATHER) ** 2 * .999 : 1;
    const p = (fold(j + FEATHER, gh) * gw + fold(i + FEATHER, gw)) * 3;
    for (let c = 0; c < 3; c++) {
      const fill = (1 - v) * top[ii][c] + v * bottom[ii][c] + (1 - u) * left[jj][c] + u * right[jj][c]
        - ((1 - u) * (1 - v) * tl[c] + u * (1 - v) * tr[c] + (1 - u) * v * bl[c] + u * v * br[c]);
      const o = (Y * W + X) * 3 + c;
      out[o] = Math.round(Math.min(255, Math.max(0, data[o] * (1 - mix) + (fill + patch[p + c] - soft[p + c]) * mix)));
    }
  }
  const image = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  await image.clone().webp({ quality: 86, effort: 6 }).toFile(OUT + name + '.webp');
  await image.clone().avif({ quality: 64, effort: 6 }).toFile(OUT + name + '.avif');
}

await mkdir(OUT, { recursive: true });
for (const [name, room] of Object.entries(ROOMS)) await plate(name, room);
await sharp('public/assets/intro/wall-centered.webp').avif({ quality: 64, effort: 6 }).toFile(OUT + 'console.avif');
await sharp('public/assets/intro/wall-centered.webp').webp({ quality: 88 }).toFile(OUT + 'console.webp');

// Foreground foliage for the homepage parallax: the rubber plant from the oak room, keyed off its pale wall.
{
  const src = mockups + 'mahadev-dhyana-stretched-canvas-room2.webp', box = { left: 22, top: 405, width: 258, height: 296 };
  const { data, info } = await sharp(src).removeAlpha().extract(box).resize({ width: box.width * 3, kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]], luma = .3 * r + .59 * g + .11 * b;
    // Leaves are dark and never redder than they are green; the window frame, pot and sideboard are.
    const alpha = Math.min(1, Math.max(0, (138 - luma) / 34)) * Math.min(1, Math.max(0, (g - r + 16) / 12));
    rgba.set([r, g, b, Math.round(alpha * 255)], i * 4);
  }
  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).blur(2.2).webp({ quality: 80, alphaQuality: 85 }).toFile(OUT + 'foliage.webp');
}
