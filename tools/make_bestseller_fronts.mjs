import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// These are wrappers, not repainted artwork. Each front embeds the exact original
// WebP bytes at its original aspect ratio. Depth and shadow sit outside the face.
export const FRONTS = [
  ['mahadev-dhyana-stretched-canvas', 613, 857],
  ['seven-white-horses-golden-sunset-canvas', 882, 586],
  ['shri-siddhivinayak-floral-canvas', 618, 865],
  ['shri-krishna-makhan-lotus-canvas', 613, 857],
  ['sacred-kashi-ghats-sunrise-canvas', 887, 590],
  ['serene-marble-buddha-mandala-canvas', 613, 857],
];

const destination = new URL('../public/assets/home-bestsellers/', import.meta.url);
mkdirSync(destination, { recursive: true });
for (const [slug, width, height] of FRONTS) {
  const original = readFileSync(new URL(`../public/assets/designs/${slug}.webp`, import.meta.url));
  const pad = 38, depth = 6;
  const x = pad, y = pad, right = x + width, bottom = y + height;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width + pad * 2}" height="${height + pad * 2}" viewBox="0 0 ${width + pad * 2} ${height + pad * 2}">
  <defs>
    <image id="original" width="${width}" height="${height}" xlink:href="data:image/webp;base64,${original.toString('base64')}"/>
    <filter id="shadow" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="9"/>
    </filter>
    <clipPath id="right"><path d="M${right} ${y}l${depth} ${depth}v${height}l-${depth}-${depth}Z"/></clipPath>
    <clipPath id="bottom"><path d="M${x} ${bottom}h${width}l${depth} ${depth}H${x + depth}Z"/></clipPath>
  </defs>
  <rect x="${x + 5}" y="${y + 10}" width="${width}" height="${height}" fill="#302925" opacity=".18" filter="url(#shadow)"/>
  <g clip-path="url(#right)"><use xlink:href="#original" transform="translate(${right + depth} ${y + depth}) scale(-1 1)"/><path d="M${right} ${y}l${depth} ${depth}v${height}l-${depth}-${depth}Z" fill="#241b13" opacity=".32"/></g>
  <g clip-path="url(#bottom)"><use xlink:href="#original" transform="translate(${x + depth} ${bottom + depth}) scale(1 -1)"/><path d="M${x} ${bottom}h${width}l${depth} ${depth}H${x + depth}Z" fill="#241b13" opacity=".24"/></g>
  <use xlink:href="#original" x="${x}" y="${y}"/>
</svg>
`;
  writeFileSync(new URL(`${slug}.svg`, destination), svg);
}
console.log(`Created ${FRONTS.length} transparent front-view canvas assets.`);
