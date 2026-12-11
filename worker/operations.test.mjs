import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activationDate, commerceMetrics, verifiedCatalogMapping, publicAnalytics } from './operations.ts';
test('automation is opt-in, uses a real past activation time', () => {
  assert.equal(activationDate(), null);
  assert.equal(activationDate('bad'), null);
  assert.equal(activationDate('2999-01-01T00:00:00Z'), null);
  assert.equal(activationDate('2025-01-01T00:00:00Z'), '2025-01-01T00:00:00.000Z');
});
test('mapping requires unique active exact SKU, size and product', () => {
  const order = { items: [{productId:'p',size:'8x12',sku:'v-one'}] };
  const product = {id:'p',status:'active',variants:{'8x12':{size:'8x12',qikinkSku:'v-one',inStock:true}}};
  assert.equal(verifiedCatalogMapping(order,[product]),true);
  assert.equal(verifiedCatalogMapping(order,[product,{...product,id:'q'}]),false);
  assert.equal(verifiedCatalogMapping(order,[{...product,status:'draft'}]),false);
});
test('paid revenue includes pending orders and contribution excludes unknown costs', () => {
  const paid={paymentProvider:'razorpay',paymentStatus:'paid',totalInr:1000,status:'pending'};
  const result=commerceMetrics([paid,{...paid,status:'delivered',finance:{fulfillmentCostInr:300,paymentFeeInr:20,refundInr:100,otherCostInr:50}},{...paid,isTest:true}]);
  assert.equal(result.totalRevenueInr,2000);
  assert.equal(result.deliveredRevenueInr,1000);
  assert.equal(result.recordedContributionInr,530);
  assert.equal(result.costedOrders,1);
});
test('only well-formed public analytics identifiers are exposed', () => {
  assert.deepEqual(publicAnalytics({GA4_MEASUREMENT_ID:'invalid',META_PIXEL_ID:'123456789'}),{ga4:null,meta:'123456789'});
});
