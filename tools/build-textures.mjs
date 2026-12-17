// Draws the small surfaces the storefront is made of:
//   public/assets/wall.webp              the plaster behind every page, a seamless tile whose average is exactly --bb-shell
//   public/assets/intro/box-paper.webp   the covering paper of the box in the opening film
//   public/assets/intro/box-lining.webp  the lining inside it
//   public/assets/intro/*-soft.webp      the hero photographs out of focus, for the first second of the film
// Usage: node tools/build-textures.mjs   (needs `sharp`, which is not a project dependency)
import sharp from 'sharp';

let seed = 20261217;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Smooth noise that repeats at the edges. `stretch` draws it out sideways into fibres. */
function layer(size, cells, stretch = 1) {
  const wide = Math.max(1, Math.round(cells / stretch)), grid = Float32Array.from({ length: wide * cells }, () => random() * 2 - 1);
  const at = (x, y) => grid[((y + cells) % cells) * wide + (x + wide) % wide], ease = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = x / size * wide, v = y / size * cells, i = Math.floor(u), j = Math.floor(v), s = ease(u - i), t = ease(v - j);
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  };
}

/** `layers` are [cells across, depth, stretch]. Relief is lit from the upper left, like every photograph and shadow on the site. */
async function surface(file, { size, colour, layers, relief, tone, grain, limit, quality }) {
  const parts = layers.map(([cells, depth, stretch]) => [layer(size, cells, stretch), depth]), height = new Float32Array(size * size), value = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) height[y * size + x] = parts.reduce((sum, [noise, depth]) => sum + noise(x, y) * depth, 0);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const here = height[y * size + x], lit = height[((y + 2) % size) * size + (x + 2) % size];
    value[y * size + x] = (here - lit) * relief + here * tone + (random() - .5) * grain;
  }
  const mean = value.reduce((a, b) => a + b) / value.length, pixels = Buffer.alloc(size * size * 3);
  value.forEach((v, i) => { const t = Math.max(-limit, Math.min(limit, v - mean)); colour.forEach((channel, c) => { pixels[i * 3 + c] = Math.round(channel + t); }); });
  const { size: bytes } = await sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).webp({ quality, effort: 6, smartSubsample: true }).toFile(file);
  console.log(file, bytes, 'bytes');
}

await surface('public/assets/wall.webp', { size: 768, colour: [233, 226, 212], layers: [[4, 5], [9, 2.2], [30, .5], [90, .45], [256, .5]], relief: 2.6, tone: .16, grain: 1.6, limit: 4, quality: 92 });
await surface('public/assets/intro/box-paper.webp', { size: 256, colour: [84, 33, 30], layers: [[20, .6], [64, 1, 3], [128, 1.2, 4]], relief: 2.6, tone: .8, grain: 4, limit: 9, quality: 80 });
await surface('public/assets/intro/box-lining.webp', { size: 256, colour: [236, 227, 210], layers: [[14, .6], [128, 1]], relief: 2, tone: .6, grain: 3, limit: 6, quality: 95 });
for (const name of ['wall', 'wall-centered']) {
  const { size } = await sharp(`public/assets/intro/${name}.webp`).resize({ width: 480 }).blur(11).webp({ quality: 90, smartSubsample: true }).toFile(`public/assets/intro/${name}-soft.webp`);
  console.log(name + '-soft', size, 'bytes');
}
