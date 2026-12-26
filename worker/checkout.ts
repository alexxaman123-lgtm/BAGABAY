import { bestCoupon, couponUnavailable, evaluateCoupon, normaliseCode } from '../src/catalog/coupons';
import type { CartItem } from '../src/types/commerce';
import { calculateOrderTotals, cartLines, shippingFor } from '../src/utils/commerceRules';
import { readCatalog, type Database } from './database';
import { ApiError, json, readBody } from './http';
import { readCoupons, readPricing, readSite } from './store';

/**
 * What the bag costs, with each listed coupon's saving and the best one, so the customer can choose. With no code
 * given, the best listed coupon is applied; with `none`, no coupon is. Every figure is worked out here, never trusted
 * from the browser, and the order is priced again the same way when it is placed.
 */
export async function quote(db: Database, request: Request): Promise<Response> {
  const body = await readBody<{ items?: CartItem[]; couponCode?: unknown; none?: unknown }>(request, 16 * 1024);
  const [products, rules, site, coupons] = await Promise.all([readCatalog(db), readPricing(db), readSite(db), readCoupons(db)]);
  let lines;
  try { lines = cartLines(Array.isArray(body.items) ? body.items : [], products); }
  catch (error) { throw new ApiError(400, error instanceof Error ? error.message : 'Check the products in your bag.'); }
  const now = new Date();
  const options = coupons.filter(c => c.listed && c.active).map(c => {
    const result = evaluateCoupon(c, lines, rules, now);
    return { code: c.code, title: c.title, ok: result.ok, discountInr: result.discountInr, reason: result.reason ?? null };
  });
  const best = bestCoupon(coupons, lines, rules, now);
  const asked = normaliseCode(body.couponCode);
  let chosen = body.none === true ? null : asked ? coupons.find(c => c.code === asked) ?? null : best ? coupons.find(c => c.code === best.code) ?? null : null;
  let problem: string | null = null;
  if (asked && !chosen && body.none !== true) problem = 'The code ' + asked + ' is not valid.';
  if (chosen) { const tried = evaluateCoupon(chosen, lines, rules, now); if (!tried.ok) { problem = tried.reason ?? 'This code cannot be used on this order.'; chosen = null; } }
  const totals = calculateOrderTotals(body.items!, products, { rules, coupon: chosen, shipping: site.shipping, now });
  return json({
    subtotalInr: totals.subtotalInr, discountInr: totals.discountInr, shippingInr: totals.shippingInr, totalInr: totals.totalInr,
    couponCode: totals.couponCode ?? null, lines: totals.items.map(i => ({ discountInr: i.discountInr ?? 0 })),
    options, best: best?.code ?? null, problem,
    // Whether any code works right now, listed or not, so the bag only asks for one when there is one to enter.
    takesCodes: coupons.some(c => couponUnavailable(c, now) === null),
    freeShippingAboveInr: site.shipping.chargeInr > 0 && site.shipping.freeAboveInr > 0 ? site.shipping.freeAboveInr : null,
    shippingIfCharged: shippingFor(site.shipping, 0),
  });
}
