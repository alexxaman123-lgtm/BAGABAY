import type { Product, SizeVariant } from '../types/commerce';
import { colourNames, dimensions, frameNames, startingVariant } from './canvasOptions';

/** "24x36-box-black" -> "24x36" */
export const sizeOf = (variant: SizeVariant): string => variant.size.split('-')[0];
/** "24x36-box-black" -> "box-black"; a bare dimension is the stretched canvas. */
export const finishOf = (variant: SizeVariant): string => variant.size.split('-').slice(1).join('-') || 'stretched';

export function finishLabel(finish: string): string {
  const [frame, colour] = finish.split('-');
  const name = frameNames[frame as keyof typeof frameNames] ?? 'Canvas';
  return colour ? `${name}, ${(colourNames[colour as keyof typeof colourNames] ?? colour).toLowerCase()}` : name;
}

export interface SizeChoice { size: string; label: string; variants: SizeVariant[] }

/** Sizes a customer can buy today, each with its in-stock finishes, cheapest first. */
export function sizeChoices(product: Product): SizeChoice[] {
  const choices = new Map<string, SizeVariant[]>();
  for (const variant of Object.values(product.variants)) {
    if (variant.inStock) choices.set(sizeOf(variant), [...(choices.get(sizeOf(variant)) ?? []), variant]);
  }
  return [...choices].map(([size, variants]) => ({
    size,
    label: dimensions(size, product.canvasFamily).inches,
    variants: [...variants].sort((a, b) => a.priceInr - b.priceInr),
  }));
}

/**
 * The one real variant shown, priced and added to the cart. A preference carried over
 * from another artwork is honoured when this artwork stocks it; otherwise the nearest
 * in-stock option is used, so the panel can never display an option the cart rejects.
 */
export function resolveVariant(product: Product, size?: string, finish?: string): SizeVariant {
  const choices = sizeChoices(product);
  if (!choices.length) return startingVariant(product);
  const start = startingVariant(product);
  const choice = choices.find(c => c.size === size) ?? choices.find(c => c.size === sizeOf(start)) ?? choices[0];
  return choice.variants.find(v => finishOf(v) === finish) ?? choice.variants[0];
}
