import type { Product } from '../types/commerce';
import { ZODIAC_SIGNS, type ZodiacSignInfo } from '../data/zodiacSigns';

/**
 * Returns the target SVG wheel rotation (in degrees) so the selected sign index
 * aligns smoothly to the 12 o'clock meridian position.
 */
export function computeWheelRotationDeg(signIndex: number, totalSigns = 12): number {
  const safeIdx = ((signIndex % totalSigns) + totalSigns) % totalSigns;
  const stepDeg = 360 / totalSigns;
  return -(safeIdx * stepDeg);
}

/**
 * Computes the shortest angular delta from currentDeg to targetDeg so GSAP
 * never spins the zodiac dial the long way around.
 */
export function shortestAngleDelta(currentDeg: number, targetDeg: number): number {
  const diff = ((targetDeg - currentDeg + 540) % 360) - 180;
  return diff;
}

/**
 * Ranks and selects catalog artworks resonating with a chosen zodiac sign.
 * Always returns at least `minCount` curated editions when products exist so
 * customers can seamlessly browse and collect for any of the 12 signs.
 */
export function matchProductsForZodiac(
  products: Product[],
  sign: ZodiacSignInfo,
  minCount = 3
): Product[] {
  if (products.length === 0) return [];

  const scored = products.map((product, index) => {
    const haystack = [
      product.title,
      product.subtitle,
      product.zodiacSign,
      product.category,
      product.description,
    ]
      .join(' ')
      .toLowerCase();

    let score = 0;
    for (const kw of sign.matchKeywords) {
      if (haystack.includes(kw.toLowerCase())) {
        score += kw.toLowerCase() === sign.id ? 10 : 3;
      }
    }

    // Deterministic tie-breaker per sign so every zodiac sign curates a distinct set
    const signIndex = ZODIAC_SIGNS.findIndex((s) => s.id === sign.id);
    const rotationOrder = (index + (signIndex >= 0 ? signIndex : 0)) % products.length;

    return { product, score, rotationOrder };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.rotationOrder - b.rotationOrder;
  });

  const matched = scored.filter((item) => item.score > 0).map((item) => item.product);
  if (matched.length >= minCount) {
    return matched.slice(0, Math.max(minCount, 4));
  }

  return scored.slice(0, Math.min(minCount, products.length)).map((item) => item.product);
}
