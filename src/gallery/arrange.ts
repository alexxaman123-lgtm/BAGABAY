import type { CanvasFamily, Product } from '../types/commerce';

export interface Row { family: CanvasFamily; works: Product[] }
const familyOf = (product: Product): CanvasFamily => product.canvasFamily ?? 'portrait';

/** Works of one shape hang together, so a row never mixes proportions. Shapes appear in the order the list first needs them. */
export function byShape(products: Product[]): Row[] {
  const rows = new Map<CanvasFamily, Product[]>();
  for (const product of products) rows.set(familyOf(product), [...(rows.get(familyOf(product)) ?? []), product]);
  return [...rows].map(([family, works]) => ({ family, works }));
}

/**
 * A short selection that fills every row of two: pairs of one shape, largest group first, up to `limit` works. A work left
 * without a partner stays on its full collection page. If nothing pairs up, the list is shown as it is.
 */
export function pairs(products: Product[], limit: number): Product[] {
  const chosen: Product[] = [];
  for (const { works } of byShape(products).sort((a, b) => b.works.length - a.works.length)) {
    const room = limit - chosen.length;
    chosen.push(...works.slice(0, Math.min(works.length, room) & ~1));
  }
  return chosen.length ? chosen : products.slice(0, limit);
}
