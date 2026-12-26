import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPricing, DEFAULT_PRICING, FRAMES, listedMrp, listedPrice, margin, minimumPrice, normalisePricing, percentOff, SIZES, STRETCHED_ONLY } from './pricing';
import { bestCoupon, DEFAULT_COUPONS, evaluateCoupon, parseCoupon, type Coupon, type CouponLine } from './coupons';
import { INITIAL_PRODUCTS } from './products';
import { calculateOrderTotals } from '../utils/commerceRules';
import { publicCatalog } from '../../server/publicData';
import type { Product } from '../types/commerce';

const square = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'square')!;
const portrait = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'portrait')!;
const coupon = (code: string) => DEFAULT_COUPONS.find(c => c.code === code)!;
const options = SIZES.flatMap(size => FRAMES.filter(frame => frame === 'stretched' || !STRETCHED_ONLY.includes(size)).map(frame => ({ size, frame, key: frame === 'stretched' ? size : size + '-' + frame + '-black' })));
const line = (product: Product, key: string, quantity = 1): CouponLine => ({ product, key, unitPriceInr: product.variants[key].priceInr, quantity });

test('the largest canvases sell at the prices the owner set, with the MRP above them', () => {
  const shown = (key: string) => [listedMrp(DEFAULT_PRICING, key), listedPrice(DEFAULT_PRICING, key)];
  assert.deepEqual(shown('24x36-floater-black'), [12000, 9999]);
  assert.deepEqual(shown('24x36-box-gold'), [9999, 7999]);
  assert.deepEqual(shown('24x36'), [6999, 5999]);
  assert.equal(listedPrice(DEFAULT_PRICING, '36x36-floater-gold'), 10999);
  assert.equal(listedPrice(DEFAULT_PRICING, '36x36-box-black'), 9999);
  assert.equal(listedPrice(DEFAULT_PRICING, '36x36'), 8999);
  assert.equal(listedPrice(DEFAULT_PRICING, '8x12-box-black'), 0, 'not made with a frame');
  assert.equal(listedPrice(DEFAULT_PRICING, 'nonsense'), 0);
});

test('every option shows the discount of its finish, keeps its margin, and costs more the larger or better framed it is', () => {
  for (const { size, frame, key } of options) {
    const price = listedPrice(DEFAULT_PRICING, key), off = percentOff(price, listedMrp(DEFAULT_PRICING, key));
    assert.ok(frame === 'stretched' ? off >= 14 && off <= 15 : frame === 'box' ? off >= 19 && off <= 20 : off === 17, key + ' is ' + off + '% off');
    const sold = margin(DEFAULT_PRICING, key, undefined, price);
    if (sold.cost.making) assert.ok(sold.rate > .6, key + ' keeps ' + Math.round(sold.rate * 100) + '%');
    const table = DEFAULT_PRICING.prices[size];
    if (!STRETCHED_ONLY.includes(size)) assert.ok(table.stretched < table.box && table.box < table.floater, size);
  }
  for (const family of [['18x18', '24x24', '36x36'], ['20x30', '24x36']] as const) for (const frame of FRAMES) {
    const prices = family.map(size => DEFAULT_PRICING.prices[size][frame]);
    assert.deepEqual(prices, [...prices].sort((x, y) => x - y));
  }
});

test('the live price list reprices every option except those with a price of their own', () => {
  const rules = normalisePricing({ ...DEFAULT_PRICING, prices: { ...DEFAULT_PRICING.prices, '24x24': { stretched: 3599, box: 5000, floater: 6499 } } });
  const own = (customPriceInr: number) => ({ ...square, variants: { ...square.variants, '24x24-box-black': { ...square.variants['24x24-box-black'], customPriceInr } } });
  const priced = applyPricing(own(5555), rules);
  assert.equal(priced.variants['24x24-box-gold'].priceInr, 5000);
  assert.equal(priced.variants['24x24-box-black'].priceInr, 5555);
  assert.equal(priced.variants['24x24-box-black'].mrpInr, 5999);
  assert.equal(priced.variants['24x24'].priceInr, 3599);
  assert.match(priced.variants['24x24'].sku!, /^BB-[A-Z0-9-]+-24X24$/);
  assert.equal(new Set(Object.values(priced.variants).map(v => v.sku)).size, Object.keys(priced.variants).length);
  // A price of its own at or above the MRP shows no discount, even over an MRP saved with the product.
  assert.ok(!('mrpInr' in applyPricing(own(5999), rules).variants['24x24-box-black']));
});

test('the store receives price and MRP for every option, and never a cost', () => {
  const [product] = publicCatalog([applyPricing(portrait, DEFAULT_PRICING)]);
  assert.deepEqual(product.variants['24x36-floater-gold'], { size: '24x36-floater-gold', label: portrait.variants['24x36-floater-gold'].label, dimensionsCm: '61.0 × 91.4 cm', priceInr: 9999, mrpInr: 12000, inStock: true });
  assert.ok(Object.values(product.variants).every(v => (v.mrpInr ?? 0) > v.priceInr));
  assert.doesNotMatch(JSON.stringify(product.variants), /cost|sku|minPrice/i);
});

test('nonsense in a saved price list falls back to the defaults, and an MRP is never below its price', () => {
  const rules = normalisePricing({ prices: { '18x18': { stretched: -5, box: 'x' }, '24x24': { stretched: 9000 }, '8x12': { box: 500 } }, mrp: { '18x18': { floater: 0 } } });
  assert.deepEqual(rules.prices['18x18'], DEFAULT_PRICING.prices['18x18']);
  assert.equal(rules.mrp['18x18'].floater, 5299);
  assert.equal(rules.mrp['24x24'].stretched, 9000);
  assert.equal(rules.prices['8x12'].box, 0);
  assert.equal(percentOff(9000, 9000), 0);
  assert.equal(percentOff(9999), 0);
});

test('a price list saved before MRPs existed keeps its costs and limits and takes the new prices', () => {
  const rules = normalisePricing({ base: { '18x18': 3000 }, boxMultiplier: 1.6, costs: { ...DEFAULT_PRICING.costs, '8x12': { stretched: 300, box: 0, floater: 0, delivery: 54 } }, packagingInr: 40, minMarginRate: .3 });
  assert.deepEqual(rules.prices, DEFAULT_PRICING.prices);
  assert.deepEqual(rules.mrp, DEFAULT_PRICING.mrp);
  assert.equal(rules.costs['8x12'].stretched, 300);
  assert.equal(rules.packagingInr, 40);
  assert.equal(rules.minMarginRate, .3);
  assert.ok(!('base' in rules) && !('boxMultiplier' in rules));
});

test('NEWYEAR10 takes 10% off every canvas', () => {
  const r = evaluateCoupon(coupon('NEWYEAR10'), [line(portrait, '8x12'), line(square, '18x18-floater-gold')], DEFAULT_PRICING);
  assert.ok(r.ok);
  assert.deepEqual(r.perLine, [85, 440]);
});

test('NEWYEAR20 covers box frames, and every item once the bag is above ₹2,500', () => {
  assert.equal(evaluateCoupon(coupon('NEWYEAR20'), [line(portrait, '8x12')], DEFAULT_PRICING).ok, false);
  const three = evaluateCoupon(coupon('NEWYEAR20'), [line(portrait, '8x12', 3)], DEFAULT_PRICING);
  assert.ok(three.ok);
  assert.equal(three.discountInr, 170 * 3);
});

test('NEWYEAR30 discounts only box and floater frames in a mixed bag, with no minimum order', () => {
  assert.equal(evaluateCoupon(coupon('NEWYEAR30'), [line(portrait, '20x30')], DEFAULT_PRICING).ok, false);
  const mixed = evaluateCoupon(coupon('NEWYEAR30'), [line(portrait, '20x30'), line(square, '18x18-floater-black')], DEFAULT_PRICING);
  assert.ok(mixed.ok);
  assert.deepEqual(mixed.perLine, [0, 1320]);
});

test('no coupon takes an option below its minimum selling price', () => {
  const guarded = { ...square, variants: { ...square.variants, '18x18-box-black': { ...square.variants['18x18-box-black'], minPriceInr: 3000 } } };
  const r = evaluateCoupon(coupon('NEWYEAR30'), [line(guarded, '18x18-box-black', 2)], DEFAULT_PRICING);
  assert.ok(r.ok && r.limitedByMinimum);
  assert.equal(r.discountInr, (3399 - 3000) * 2);
  // With no minimum of its own, the floor keeps the margin above costs.
  const floor = minimumPrice(DEFAULT_PRICING, '36x36-floater-gold', square.variants['36x36-floater-gold']);
  assert.ok(floor > 3150 + 700 && floor < square.variants['36x36-floater-gold'].priceInr);
  const tight = normalisePricing({ ...DEFAULT_PRICING, minMarginRate: 0.85 });
  const capped = evaluateCoupon(coupon('NEWYEAR30'), [line(square, '18x18-box-black')], tight);
  assert.ok(!capped.ok || capped.discountInr < Math.round(3399 * 0.3));
});

test('the best listed coupon is recommended, hidden or spent ones are not', () => {
  const bag = [line(square, '24x24-floater-gold'), line(portrait, '20x30')];
  assert.equal(bestCoupon(DEFAULT_COUPONS, bag, DEFAULT_PRICING)!.code, 'NEWYEAR20'); // 20% of the whole bag beats 30% of one frame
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
  assert.deepEqual(totals.items.map(i => i.discountInr), [1320, 0]);
  assert.equal(totals.totalInr, totals.subtotalInr - 1320);
  assert.ok(totals.items.every(i => i.internalSku));
  assert.throws(() => calculateOrderTotals([cart[1]], products, { coupon: coupon('NEWYEAR30') }), /box and floater/);
  const shipped = calculateOrderTotals([cart[1]], products, { shipping: { chargeInr: 99, freeAboveInr: 5000 } });
  assert.equal(shipped.shippingInr, 99);
  assert.equal(calculateOrderTotals(cart, products, { shipping: { chargeInr: 99, freeAboveInr: 5000 } }).shippingInr, 0);
});
