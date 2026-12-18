import test from 'node:test';
import assert from 'node:assert/strict';
import { commerceMetrics } from '../../worker/operations';
import { byShape, pairs } from '../gallery/arrange';
import { INITIAL_PRODUCTS } from '../catalog/products';
import type { Order } from '../types/commerce';
import { audience, before, bestsellers, buckets, dayOf, fromIso, isoDay, series, spanFor, totals, within } from './stats';

const order = (createdAt: string, totalInr: number, extra: Partial<Order> = {}): Order => ({
  id: createdAt + totalInr, orderNumber: 'BB1', createdAt, gateway: 'Prepaid', status: 'pending', subtotalInr: totalInr + 100, discountInr: 100, shippingInr: 0, totalInr, qikinkSyncState: 'not_synced', paymentProvider: 'razorpay', paymentStatus: 'paid',
  items: [{ productId: 'p1', title: 'One', size: '24x36', sku: '', unitPriceInr: totalInr, quantity: 2, lineTotalInr: totalInr * 2, imageUrl: '' }],
  shippingAddress: { firstName: 'Sample', lastName: 'Customer', email: 'A@example.com', phone: '', address1: '', address2: '', city: '', province: '', zip: '', countryCode: 'IN' }, ...extra,
});
const NOW = Date.parse('2026-12-17T06:00:00Z');

test('a day starts at midnight in India', () => {
  assert.equal(isoDay(dayOf('2026-12-16T18:29:59Z')), '2026-12-16');
  assert.equal(isoDay(dayOf('2026-12-16T18:30:00Z')), '2026-12-17');
  assert.equal(fromIso('2026-12-17'), dayOf(NOW));
});

test('totals agree with the server and leave test and unpaid orders out', () => {
  const orders = [order('2026-12-17T01:00:00Z', 900), order('2026-12-10T01:00:00Z', 2100, { status: 'delivered', finance: { fulfillmentCostInr: 800, paymentFeeInr: 40, refundInr: 100, otherCostInr: 0 }, shippingAddress: { ...order('', 0).shippingAddress, email: 'a@example.com' } }),
    order('2026-12-11T01:00:00Z', 5000, { isTest: true }), order('2026-12-12T01:00:00Z', 7000, { paymentStatus: 'pending' })];
  const mine = totals(orders), server = commerceMetrics(orders.filter(o => !o.isTest));
  assert.deepEqual([mine.revenue, mine.delivered, mine.costs, mine.contribution, mine.costed, mine.paidOrders], [server.totalRevenueInr, server.deliveredRevenueInr, server.knownCostsInr, server.recordedContributionInr, server.costedOrders, server.paidOrders]);
  assert.deepEqual([mine.orders, mine.average, mine.customers, mine.repeat, mine.units], [3, 1500, 1, 1, 4]);
  assert.equal(bestsellers(orders)[0].units, 4);
});

test('every order in a period lands in exactly one step of the chart', () => {
  const orders = Array.from({ length: 400 }, (_, i) => order(new Date(NOW - i * 216e5).toISOString(), 100 + i));
  for (const range of ['1', '7', '30', '90', '365', 'all'] as const) {
    const span = spanFor(range, orders, { from: 0, to: 0 }, NOW), steps = buckets(span);
    assert.equal(steps[0].from, span.from); assert.equal(steps.at(-1)!.to, span.to);
    for (let i = 1; i < steps.length; i++) assert.equal(steps[i].from, steps[i - 1].to + 1);
    assert.equal(series(orders, span, list => totals(list).revenue).reduce((n, p) => n + p.value, 0), totals(within(orders, span)).revenue);
    assert.ok(steps.length <= 45);
  }
  const week = spanFor('7', orders, { from: 0, to: 0 }, NOW);
  assert.deepEqual([week.to - week.from, before(week).to, before(week).to - before(week).from], [6, week.from - 1, 6]);
});

test('shapes never share a row and short selections fill their rows', () => {
  const rows = byShape(INITIAL_PRODUCTS);
  assert.equal(rows.reduce((n, row) => n + row.works.length, 0), INITIAL_PRODUCTS.length);
  for (const row of rows) assert.ok(row.works.every(p => (p.canvasFamily ?? 'portrait') === row.family));
  for (const limit of [4, 6]) for (const row of byShape(pairs(INITIAL_PRODUCTS, limit))) assert.equal(row.works.length % 2, 0);
  assert.equal(new Set(pairs(INITIAL_PRODUCTS, 6)).size, 6);
});

test('channel share counts each buyer once, normalizes regions and never imputes missing sources', () => {
  const one = order('2026-12-02',100,{source:'Google'}), two=order('2026-12-03',400,{source:'Instagram'}), three=order('2026-12-01',500);
  one.shippingAddress.province='Delhi';two.shippingAddress.province='delhi ';three.shippingAddress.email='new@example.invalid';
  const list=[two,three,one,order('2026-12-01',900,{isTest:true}),order('2026-12-01',500,{paymentStatus:'pending'})];
  assert.equal(audience(list,'customers','source').total,2);
  assert.deepEqual(audience(list,'customers','source').rows.map(x=>[x.label,x.percent]),[['Unknown',50],['Google',50]]);
  assert.equal(audience(list,'orders','province').rows[0].amount,2);
  assert.equal(audience(list,'revenue','source').total,1000);
  assert.deepEqual(audience([],'orders','city').rows,[]);
});

test('campaign and referral classification is limited to coarse channel names', async()=>{
  const {channelFor,validChannel}=await import('../utils/source.ts');
  const url = new URL('https://bagabay.com/shop');
  assert.equal(channelFor(url,'https://l.instagram.com/abc'),'Instagram');
  assert.equal(channelFor(url,'https://evilgoogle.com/'),'Referral');
  assert.equal(channelFor(url,''),'Direct');
  assert.equal(channelFor(new URL('?utm_source=fb',url),''),'Facebook');
  assert.equal(channelFor(new URL('?utm_source=private%40example.com',url),''),'Other campaign');
  assert.equal(validChannel('private@example.com'),false);
});
