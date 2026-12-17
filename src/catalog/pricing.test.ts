import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPricing, DEFAULT_PRICING, listedPrice, minimumPrice, normalisePricing, sizePrices } from './pricing';
import { bestCoupon, DEFAULT_COUPONS, evaluateCoupon, parseCoupon, type Coupon, type CouponLine } from './coupons';
import { INITIAL_PRODUCTS } from './products';
import { calculateOrderTotals } from '../utils/commerceRules';
import type { Product } from '../types/commerce';

const square = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'square')!;
const portrait = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'portrait')!;
const coupon = (code: string) => DEFAULT_COUPONS.find(c => c.code === code)!;
const line = (product: Product, key: string, quantity = 1): CouponLine => ({ product, key, unitPriceInr: product.variants[key].priceInr, quantity });

test('frame prices follow the stretched price: box × 1.45, floater listed so 30% off lands on twice the box price', () => {
  for (const size of ['18x18', '24x24', '36x36', '20x30', '24x36'] as const) {
    const p = sizePrices(DEFAULT_PRICING, size);
    assert.equal(p.stretched, DEFAULT_PRICING.base[size]);
    assert.equal(p.box, Math.round(p.stretched * 1.45));
    assert.equal(p.floaterTarget, p.box * 2);
    assert.equal(p.floater, Math.round(p.floaterTarget / 0.7));
    assert.ok(Math.abs(p.floater - Math.round(p.floater * 0.3) - p.floaterTarget) <= 1, size + ' floater after 30% is its target');
  }
  assert.deepEqual(sizePrices(DEFAULT_PRICING, '18x18'), { stretched: 2858, box: 4144, floaterTarget: 8288, floater: 11840 });
  assert.equal(listedPrice(DEFAULT_PRICING, '8x12'), 999);
  assert.equal(listedPrice(DEFAULT_PRICING, '16x20'), 1999);
  assert.equal(listedPrice(DEFAULT_PRICING, '36x36-box-gold'), listedPrice(DEFAULT_PRICING, '36x36-box-black'));
});

test('the live price list reprices every option except those with a price of their own', () => {
  const rules = normalisePricing({ ...DEFAULT_PRICING, boxMultiplier: 1.5 });
  const custom = { ...square, variants: { ...square.variants, '24x24-box-black': { ...square.variants['24x24-box-black'], customPriceInr: 5555 } } };
  const priced = applyPricing(custom, rules);
  assert.equal(priced.variants['24x24-box-gold'].priceInr, Math.round(4169 * 1.5));
  assert.equal(priced.variants['24x24-box-black'].priceInr, 5555);
  assert.equal(priced.variants['24x24'].priceInr, 4169);
  assert.match(priced.variants['24x24'].sku!, /^BB-[A-Z0-9-]+-24X24$/);
  assert.equal(new Set(Object.values(priced.variants).map(v => v.sku)).size, Object.keys(priced.variants).length);
});

test('nonsense in a saved price list falls back to the defaults', () => {
  const rules = normalisePricing({ base: { '18x18': -5, '24x24': 'x' }, boxMultiplier: 0, floaterPlannedDiscount: 2 });
  assert.equal(rules.base['18x18'], 2858);
  assert.equal(rules.boxMultiplier, 1.45);
  assert.equal(rules.floaterPlannedDiscount, 0.3);
});

test('NEWYEAR10 takes 10% off every canvas', () => {
  const r = evaluateCoupon(coupon('NEWYEAR10'), [line(portrait, '8x12'), line(square, '18x18-floater-gold')], DEFAULT_PRICING);
  assert.ok(r.ok);
  assert.deepEqual(r.perLine, [100, 1184]);
});

test('NEWYEAR20 covers box frames, and every item once the bag is above ₹2,500', () => {
  assert.equal(evaluateCoupon(coupon('NEWYEAR20'), [line(portrait, '8x12')], DEFAULT_PRICING).ok, false);
  const three = evaluateCoupon(coupon('NEWYEAR20'), [line(portrait, '8x12', 3)], DEFAULT_PRICING);
  assert.ok(three.ok);
  assert.equal(three.discountInr, 200 * 3);
});

test('NEWYEAR30 discounts only box and floater frames in a mixed bag, with no minimum order', () => {
  assert.equal(evaluateCoupon(coupon('NEWYEAR30'), [line(portrait, '20x30')], DEFAULT_PRICING).ok, false);
  const mixed = evaluateCoupon(coupon('NEWYEAR30'), [line(portrait, '20x30'), line(square, '18x18-floater-black')], DEFAULT_PRICING);
  assert.ok(mixed.ok);
  assert.deepEqual(mixed.perLine, [0, 3552]);
  assert.equal(square.variants['18x18-floater-black'].priceInr - 3552, 8288);
});

test('no coupon takes an option below its minimum selling price', () => {
  const guarded = { ...square, variants: { ...square.variants, '18x18-box-black': { ...square.variants['18x18-box-black'], minPriceInr: 4000 } } };
  const r = evaluateCoupon(coupon('NEWYEAR30'), [line(guarded, '18x18-box-black', 2)], DEFAULT_PRICING);
  assert.ok(r.ok && r.limitedByMinimum);
  assert.equal(r.discountInr, (4144 - 4000) * 2);
  // With no minimum of its own, the floor keeps the margin above costs.
  const floor = minimumPrice(DEFAULT_PRICING, '36x36-floater-gold', square.variants['36x36-floater-gold']);
  assert.ok(floor > 3150 + 700 && floor < square.variants['36x36-floater-gold'].priceInr);
  const tight = normalisePricing({ ...DEFAULT_PRICING, minMarginRate: 0.85 });
  const capped = evaluateCoupon(coupon('NEWYEAR30'), [line(square, '18x18-box-black')], tight);
  assert.ok(!capped.ok || capped.discountInr < Math.round(4144 * 0.3));
});

test('the best listed coupon is recommended, hidden or spent ones are not', () => {
  const bag = [line(square, '24x24-floater-gold'), line(portrait, '20x30')];
  assert.equal(bestCoupon(DEFAULT_COUPONS, bag, DEFAULT_PRICING)!.code, 'NEWYEAR30'); // 30% of ₹17,271 beats 20% of the whole bag
  const big = [line(portrait, '24x36', 3), line(square, '18x18-box-black')];
  assert.equal(bestCoupon(DEFAULT_COUPONS, big, DEFAULT_PRICING)!.code, 'NEWYEAR20'); // 20% of everything beats 30% of one frame
  const onlyFrame = [line(square, '24x24-floater-gold')];
  assert.equal(bestCoupon(DEFAULT_COUPONS, onlyFrame, DEFAULT_PRICING)!.code, 'NEWYEAR30');
  const spent: Coupon[] = DEFAULT_COUPONS.map(c => c.code === 'NEWYEAR30' ? { ...c, usageLimit: 5, used: 5 } : c);
  assert.equal(bestCoupon(spent, onlyFrame, DEFAULT_PRICING)!.code, 'NEWYEAR20');
  const hidden: Coupon[] = DEFAULT_COUPONS.map(c => ({ ...c, listed: false }));
  assert.equal(bestCoupon(hidden, onlyFrame, DEFAULT_PRICING), null);
  const expired = { ...coupon('NEWYEAR10'), expiresAt: '2020-01-01T00:00:00.000Z' };
  assert.match(evaluateCoupon(expired, onlyFrame, DEFAULT_PRICING).reason!, /expired/);
});

test('fixed and capped coupons, and admin input checks', () => {
  const fixed = parseCoupon({ code: 'flat500', kind: 'fixed', value: 500, maxDiscountInr: 300 });
  assert.ok(!('error' in fixed));
  assert.equal(fixed.code, 'FLAT500');
  assert.equal(evaluateCoupon(fixed, [line(portrait, '20x30')], DEFAULT_PRICING).discountInr, 300);
  assert.ok('error' in parseCoupon({ code: 'X', kind: 'percent', value: 10 }));
  assert.ok('error' in parseCoupon({ code: 'BIG', kind: 'percent', value: 95 }));
  assert.ok('error' in parseCoupon({ code: 'DATES', kind: 'percent', value: 10, startsAt: '2027-02-01', expiresAt: '2027-01-01' }));
});

test('an order applies one coupon, records each line\'s saving, and refuses a coupon that does not apply', () => {
  const cart = [{ productId: square.id, size: '18x18-floater-black' as const, quantity: 1 }, { productId: portrait.id, size: '20x30' as const, quantity: 1 }];
  const products = [{ ...portrait, variants: { ...portrait.variants, '20x30': { ...portrait.variants['20x30'], inStock: true } } }, square];
  const totals = calculateOrderTotals(cart, products, { coupon: coupon('NEWYEAR30') });
  assert.equal(totals.couponCode, 'NEWYEAR30');
  assert.deepEqual(totals.items.map(i => i.discountInr), [3552, 0]);
  assert.equal(totals.totalInr, totals.subtotalInr - 3552);
  assert.ok(totals.items.every(i => i.internalSku));
  assert.throws(() => calculateOrderTotals([cart[1]], products, { coupon: coupon('NEWYEAR30') }), /box and floater/);
  const shipped = calculateOrderTotals([cart[1]], products, { shipping: { chargeInr: 99, freeAboveInr: 5000 } });
  assert.equal(shipped.shippingInr, 99);
  assert.equal(calculateOrderTotals(cart, products, { shipping: { chargeInr: 99, freeAboveInr: 5000 } }).shippingInr, 0);
});
