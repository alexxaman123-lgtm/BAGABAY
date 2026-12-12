import type { CanvasFamily, CanvasFrame, CanvasSize, FrameColour, PrintSizeKey, Product, SizeVariant } from '../types/commerce';

// Delivery-inclusive list prices. The pricing tests verify the supplier costs,
// delivery allowances and margin after the automatic checkout offer.
const prices: Record<CanvasSize, Record<CanvasFrame, number>> = {
  // Vertical (portrait) designs only, per Aman 2026-12-13. Stretched canvas only.
  '8x12': { stretched: 999, box: 999, floater: 999 },
  '16x20': { stretched: 1999, box: 1999, floater: 1999 },
  '18x18': { stretched: 1999, box: 3345, floater: 4337 },
  '24x24': { stretched: 2499, box: 4975, floater: 6723 },
  '36x36': { stretched: 4499, box: 9009, floater: 12942 },
  '20x30': { stretched: 4095, box: 5043, floater: 6757 },
  '24x36': { stretched: 5244, box: 6454, floater: 9076 },
};

export const frameNames = { stretched: 'Stretched canvas', box: 'Box frame', floater: 'Floater frame' };
export const colourNames = { black: 'Black', gold: 'Gold' };
export const canvasSizes = (family: CanvasFamily): CanvasSize[] =>
  family === 'square' ? ['18x18', '24x24', '36x36']
  : family === 'portrait' ? ['8x12', '16x20', '20x30', '24x36']
  : ['20x30', '24x36'];

export function optionKey(size: CanvasSize, frame: CanvasFrame, colour: FrameColour): PrintSizeKey {
  return frame === 'stretched' ? size : `${size}-${frame}-${colour}`;
}

export function dimensions(size: string, family?: CanvasFamily) {
  const sides = size.split('-')[0].split('x').map(Number);
  if (family === 'landscape') sides.reverse();
  return { inches: sides.join(' × ') + ' in', cm: sides.map(n => (n * 2.54).toFixed(1)).join(' × ') + ' cm' };
}

export function makeCanvasVariants(family: CanvasFamily, previous: Product['variants'] = {}): Product['variants'] {
  const variants: Product['variants'] = {};
  for (const size of canvasSizes(family)) {
    const dim = dimensions(size, family);
    for (const frame of (size === '8x12' || size === '16x20' ? ['stretched'] : Object.keys(frameNames)) as CanvasFrame[]) {
      const priceInr = prices[size][frame];
      for (const colour of (frame === 'stretched' ? ['black'] : ['black', 'gold']) as FrameColour[]) {
        const key = optionKey(size, frame, colour);
        const supplier = frame !== 'stretched' || size !== '20x30';
        const old = previous[key];
        const qikinkSku = old?.qikinkSku ?? '';
        const finish = frameNames[frame] + (frame === 'stretched' ? '' : ' · ' + colourNames[colour]);
        variants[key] = { size: key, label: dim.inches + ' · ' + finish, dimensionsCm: dim.cm, priceInr,
          fulfillmentProvider: supplier ? 'supplier' : 'qikink',
          qikinkSku: !supplier && /^v-[A-Za-z0-9_-]{1,126}$/.test(qikinkSku) ? qikinkSku : '',
          inStock: supplier ? old?.inStock !== false : Boolean(old?.inStock && /^v-[A-Za-z0-9_-]{1,126}$/.test(qikinkSku)) };
      }
    }
  }
  return variants;
}

export function startingVariant(product: Product): SizeVariant {
  const variants = Object.values(product.variants);
  const available = variants.filter(v => v.inStock);
  return (available.length ? available : variants).reduce((a, b) => a.priceInr <= b.priceInr ? a : b);
}

export function upgradeCanvas(product: Product, seed?: Product): Product {
  if (product.canvasFamily === 'portrait') {
    // Stored overrides predate the 8x12 / 16x20 vertical sizes: add any that are
    // missing at the seed price, keep every stored price/stock/SKU untouched.
    const fresh = makeCanvasVariants('portrait');
    const variants = { '8x12': fresh['8x12'], '16x20': fresh['16x20'], ...product.variants };
    return { ...product, variants };
  }
  if (product.canvasFamily === 'square') {
    // Square stretched prices set by Aman 2026-12-13; stored overrides predate them.
    const fresh = makeCanvasVariants('square');
    const variants = { ...product.variants };
    for (const key of ['18x18', '24x24', '36x36'] as const) {
      if (variants[key]) variants[key] = { ...variants[key], priceInr: fresh[key].priceInr };
    }
    return { ...product, variants };
  }
  if (product.canvasFamily || !seed?.canvasFamily) return product;
  return { ...product, canvasFamily: seed.canvasFamily, description: product.description.replace(/ready to hang in three sizes/gi, 'ready to hang'), variants: makeCanvasVariants(seed.canvasFamily, product.variants) };
}
