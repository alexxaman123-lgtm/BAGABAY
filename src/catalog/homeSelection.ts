import type { Product, SizeVariant } from '../types/commerce';
import { dimensions } from './canvasOptions';

export interface SizeChoice { size: string; label: string; variants: SizeVariant[] }

/** Sizes a customer can buy today, each with its in-stock finishes, cheapest first. */
export function sizeChoices(product: Product): SizeChoice[] {
  const choices = new Map<string, SizeVariant[]>();
  for (const variant of Object.values(product.variants)) {
    const size = variant.size.split('-')[0]; // "24x36-box-black" -> "24x36"
    if (variant.inStock) choices.set(size, [...(choices.get(size) ?? []), variant]);
  }
  return [...choices].map(([size, variants]) => ({
    size,
    label: dimensions(size, product.canvasFamily).inches,
    variants: [...variants].sort((a, b) => a.priceInr - b.priceInr),
  }));
}
