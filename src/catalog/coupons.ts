import type { CanvasFrame, CanvasSize, Product } from '../types/commerce';
import { minimumPrice, parseOption, type PricingRules } from './pricing';

export interface Coupon {
  code: string;
  /** Shown to customers next to the code. */
  title: string;
  active: boolean;
  /** Listed at checkout for anyone. A hidden coupon works only when its code is typed in. */
  listed: boolean;
  kind: 'percent' | 'fixed';
  /** Percent off (1 to 90), or rupees off the eligible items. */
  value: number;
  /** Which items it applies to. An empty list means any. */
  frames: CanvasFrame[];
  sizes: CanvasSize[];
  productIds: string[];
  /** The bag must come to at least this, before any discount. */
  minSpendInr: number;
  /** From this bag total, every item qualifies whatever its finish, size or product. */
  allItemsAboveInr: number | null;
  /** Most it can take off one order. */
  maxDiscountInr: number | null;
  /** How many paid orders may use it. */
  usageLimit: number | null;
  used: number;
  startsAt: string | null;
  expiresAt: string | null;
}

export const DEFAULT_COUPONS: Coupon[] = [
  { code: 'NEWYEAR10', title: '10% off every canvas', active: true, listed: true, kind: 'percent', value: 10, frames: [], sizes: [], productIds: [], minSpendInr: 0, allItemsAboveInr: null, maxDiscountInr: null, usageLimit: null, used: 0, startsAt: null, expiresAt: null },
  { code: 'NEWYEAR20', title: '20% off box frames, and on any order above ₹2,500', active: true, listed: true, kind: 'percent', value: 20, frames: ['box'], sizes: [], productIds: [], minSpendInr: 0, allItemsAboveInr: 2500, maxDiscountInr: null, usageLimit: null, used: 0, startsAt: null, expiresAt: null },
  { code: 'NEWYEAR30', title: '30% off box and floater frames', active: true, listed: true, kind: 'percent', value: 30, frames: ['box', 'floater'], sizes: [], productIds: [], minSpendInr: 0, allItemsAboveInr: null, maxDiscountInr: null, usageLimit: null, used: 0, startsAt: null, expiresAt: null },
];

export const normaliseCode = (code: unknown) => typeof code === 'string' ? code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32) : '';

/** Checks a coupon sent from admin. Returns the clean coupon or the first problem, in plain words. */
export function parseCoupon(input: Record<string, unknown>, used = 0): Coupon | { error: string } {
  const code = normaliseCode(input.code);
  if (code.length < 3) return { error: 'The code needs at least 3 letters or numbers.' };
  const kind = input.kind === 'fixed' ? 'fixed' : 'percent';
  const value = Number(input.value);
  if (!Number.isFinite(value) || value <= 0 || (kind === 'percent' ? value > 90 : value > 1000000)) return { error: kind === 'percent' ? 'Percent off must be between 1 and 90.' : 'Enter the rupees off as a positive amount.' };
  const list = <T extends string>(v: unknown, allowed: readonly T[]) => Array.isArray(v) ? [...new Set(v.filter((x): x is T => allowed.includes(x as T)))] : [];
  const amount = (v: unknown) => v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : NaN;
  const minSpend = amount(input.minSpendInr) ?? 0, allAbove = amount(input.allItemsAboveInr), max = amount(input.maxDiscountInr), limit = amount(input.usageLimit);
  if ([minSpend, allAbove, max, limit].some(v => Number.isNaN(v))) return { error: 'Amounts and limits must be whole positive numbers, or left empty.' };
  const date = (v: unknown) => typeof v === 'string' && v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null;
  const startsAt = date(input.startsAt), expiresAt = date(input.expiresAt);
  if (startsAt && expiresAt && startsAt >= expiresAt) return { error: 'The end date must come after the start date.' };
  return {
    code, title: typeof input.title === 'string' && input.title.trim() ? input.title.trim().slice(0, 80) : (kind === 'percent' ? value + '% off' : '₹' + value + ' off'),
    active: input.active !== false, listed: input.listed !== false, kind, value: Math.round(value),
    frames: list(input.frames, ['stretched', 'box', 'floater'] as const), sizes: list(input.sizes, ['8x12', '16x20', '18x18', '24x24', '36x36', '20x30', '24x36'] as const),
    productIds: Array.isArray(input.productIds) ? [...new Set(input.productIds.filter((x): x is string => typeof x === 'string' && /^[a-z0-9-]{1,80}$/i.test(x)))] : [],
    minSpendInr: minSpend as number, allItemsAboveInr: allAbove as number | null, maxDiscountInr: max as number | null, usageLimit: limit as number | null, used, startsAt, expiresAt,
  };
}

export interface CouponLine { product: Product; key: string; unitPriceInr: number; quantity: number }
export interface CouponResult { code: string; ok: boolean; reason?: string; discountInr: number; perLine: number[]; limitedByMinimum: boolean }

/** Why a coupon cannot be used right now, or null. Does not look at the bag. */
export function couponUnavailable(coupon: Coupon, now = new Date()): string | null {
  if (!coupon.active) return 'This code is not active.';
  if (coupon.startsAt && now < new Date(coupon.startsAt)) return 'This code is not active yet.';
  if (coupon.expiresAt && now > new Date(coupon.expiresAt)) return 'This code has expired.';
  if (coupon.usageLimit !== null && coupon.used >= coupon.usageLimit) return 'This code has been fully used.';
  return null;
}

/**
 * What a coupon takes off a bag. Only eligible items are discounted, and no item goes below its minimum selling
 * price. Rupees, whole, per line.
 */
export function evaluateCoupon(coupon: Coupon, lines: CouponLine[], rules: PricingRules, now = new Date()): CouponResult {
  const none = (reason: string): CouponResult => ({ code: coupon.code, ok: false, reason, discountInr: 0, perLine: lines.map(() => 0), limitedByMinimum: false });
  const blocked = couponUnavailable(coupon, now);
  if (blocked) return none(blocked);
  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceInr * line.quantity, 0);
  if (subtotal < coupon.minSpendInr) return none('Add ₹' + (coupon.minSpendInr - subtotal).toLocaleString('en-IN') + ' more to use this code.');
  const everything = coupon.allItemsAboveInr !== null && subtotal >= coupon.allItemsAboveInr;
  const eligible = lines.map(line => {
    if (everything) return true;
    const { size, frame } = parseOption(line.key);
    return (!coupon.frames.length || coupon.frames.includes(frame)) && (!coupon.sizes.length || coupon.sizes.includes(size)) && (!coupon.productIds.length || coupon.productIds.includes(line.product.id));
  });
  if (!eligible.some(Boolean)) {
    const framed = coupon.frames.filter(f => f !== 'stretched'), parts = [...(coupon.frames.includes('stretched') ? ['stretched canvases'] : []), ...(framed.length ? [framed.join(' and ') + ' frames'] : [])];
    const what = parts.length ? parts.join(' and ') : coupon.sizes.length ? coupon.sizes.map(s => s.replace('x', ' × ')).join(', ') + ' canvases' : 'selected artworks';
    return none(coupon.allItemsAboveInr !== null ? 'Applies to ' + what + ', or to any order above ₹' + coupon.allItemsAboveInr.toLocaleString('en-IN') + '.' : 'Applies only to ' + what + '.');
  }
  const eligibleTotal = lines.reduce((sum, line, i) => sum + (eligible[i] ? line.unitPriceInr * line.quantity : 0), 0);
  let limited = false;
  let perLine = lines.map((line, i) => {
    if (!eligible[i]) return 0;
    const variant = line.product.variants[line.key];
    const floor = variant ? minimumPrice(rules, line.key, { ...variant, priceInr: line.unitPriceInr }) : line.unitPriceInr;
    const room = Math.max(0, line.unitPriceInr - floor) * line.quantity;
    const wanted = coupon.kind === 'percent' ? Math.round(line.unitPriceInr * coupon.value / 100) * line.quantity : Math.round(coupon.value * line.unitPriceInr * line.quantity / eligibleTotal);
    if (wanted > room) limited = true;
    return Math.min(wanted, room);
  });
  let total = perLine.reduce((a, b) => a + b, 0);
  if (coupon.maxDiscountInr !== null && total > coupon.maxDiscountInr) {
    const share = coupon.maxDiscountInr / total;
    perLine = perLine.map(v => Math.floor(v * share));
    total = perLine.reduce((a, b) => a + b, 0);
  }
  if (total <= 0) return { ...none(limited ? 'These items are already at their lowest price.' : 'This code takes nothing off this bag.'), limitedByMinimum: limited };
  return { code: coupon.code, ok: true, discountInr: total, perLine, limitedByMinimum: limited };
}

/** The coupon that saves the most on this bag, among those listed for customers. Ties go to the first. */
export function bestCoupon(coupons: Coupon[], lines: CouponLine[], rules: PricingRules, now = new Date()): CouponResult | null {
  let best: CouponResult | null = null;
  for (const coupon of coupons) {
    if (!coupon.listed) continue;
    const result = evaluateCoupon(coupon, lines, rules, now);
    if (result.ok && (!best || result.discountInr > best.discountInr)) best = result;
  }
  return best;
}
