import type { CanvasFamily, CanvasFrame, CanvasSize, FrameColour, PrintSizeKey, Product, SizeVariant } from '../types/commerce';
import { DEFAULT_PRICING, listedMrp, listedPrice, STRETCHED_ONLY } from './pricing';

// Seed prices come from the default price list. The live price list is in the database and is applied when the
// catalogue is read (see applyPricing), so a price change in admin needs no deploy.

export const frameNames = { stretched: 'Stretched canvas', box: 'Box frame', floater: 'Floater frame' };
export const colourNames: Record<FrameColour, string> = { black: 'Black', gold: 'Gold', white: 'White' };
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
    for (const frame of (STRETCHED_ONLY.includes(size) ? ['stretched'] : Object.keys(frameNames)) as CanvasFrame[]) {
      const priceInr = listedPrice(DEFAULT_PRICING, optionKey(size, frame, 'black')), mrpInr = listedMrp(DEFAULT_PRICING, optionKey(size, frame, 'black'));
      for (const colour of (frame === 'stretched' ? ['black'] : Object.keys(colourNames)) as FrameColour[]) {
        const key = optionKey(size, frame, colour);
        const supplier = frame !== 'stretched' || size !== '20x30';
        const old = previous[key];
        const qikinkSku = old?.qikinkSku ?? '';
        const finish = frameNames[frame] + (frame === 'stretched' ? '' : ' · ' + colourNames[colour]);
        variants[key] = { size: key, label: dim.inches + ' · ' + finish, dimensionsCm: dim.cm, priceInr, ...(mrpInr > priceInr && { mrpInr }),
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

/** Options that came after some products were stored: the two small vertical sizes, and white frames. */
const cameLater = (key: string) => key === '8x12' || key === '16x20' || key.endsWith('-white');
/**
 * Adds the options a stored product predates, in the order the shop lists them. Every stored price, stock and SKU is
 * kept. A white frame can be ordered wherever the same frame can be ordered in another colour.
 */
function withLaterOptions(product: Product, family: CanvasFamily): Product {
  const fresh = makeCanvasVariants(family), stored = product.variants;
  const offered = (key: string) => { const alike = Object.keys(colourNames).map(colour => stored[key.replace('-white', '-' + colour)]).filter(Boolean); return !alike.length || alike.some(v => v.inStock); };
  const variants: Product['variants'] = {};
  for (const key of new Set([...Object.keys(fresh), ...Object.keys(stored)])) {
    if (stored[key]) variants[key] = stored[key];
    else if (cameLater(key)) variants[key] = key.endsWith('-white') ? { ...fresh[key], inStock: offered(key) } : fresh[key];
  }
  return { ...product, variants };
}

export function upgradeCanvas(product: Product, seed?: Product): Product {
  if (product.canvasFamily) return withLaterOptions(product, product.canvasFamily);
  if (!seed?.canvasFamily) return product;
  return { ...product, canvasFamily: seed.canvasFamily, description: product.description.replace(/ready to hang in three sizes/gi, 'ready to hang'), variants: makeCanvasVariants(seed.canvasFamily, product.variants) };
}
