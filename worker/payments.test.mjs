import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../worker/index.ts';
import { initializeDatabase, readCatalog, writeCatalogOverride } from '../worker/database.ts';

class SQLiteBinding {
  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.pending = Promise.resolve();
  }
  prepare(sql) {
    const lazy = values => ({
      bind: (...next) => lazy(next),
      first: async () => this.db.prepare(sql).get(...values) ?? null,
      all: async () => ({ results: this.db.prepare(sql).all(...values) }),
      run: async () => ({ meta: { changes: Number(this.db.prepare(sql).run(...values).changes) } }),
    });
    return lazy([]);
  }
  batch(statements) {
    const run = async () => {
      this.db.exec('BEGIN IMMEDIATE');
      try {
        const result = [];
        for (const statement of statements) result.push(await statement.run());
        this.db.exec('COMMIT');
        return result;
      } catch (error) {
        this.db.exec('ROLLBACK');
        throw error;
      }
    };
    const result = this.pending.then(run);
    this.pending = result.catch(() => {});
    return result;
  }
}

const address = {
  firstName: 'Sample', lastName: 'Customer', email: 'test@example.com', phone: '9999999999',
  address1: '100 Test Address', address2: '', city: 'Bengaluru', province: 'Karnataka', zip: '560001', countryCode: 'IN',
};
const secret = 'mock-razorpay-secret';
const webhookSecret = 'mock-webhook-secret';
const sign = (text, key = secret) => createHmac('sha256', key).update(text).digest('hex');

function request(env, path, body, headers = {}) {
  return worker.fetch(new Request('https://bagabay.com' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...headers, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
}

test('online payments preserve captured status, reject forged callbacks, and deduplicate confirmations', async () => {
  const DB = new SQLiteBinding();
  const env = {
    DB, CHECKOUT_ENABLED: 'true', RAZORPAY_MODE: 'live', RAZORPAY_KEY_ID: 'rzp_live_fixture',
    RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    API_RATE_LIMIT: { limit: async () => ({ success: true }) },
  };
  const originalFetch = globalThis.fetch;
  const providerOrders = new Map();
  const payments = new Map();
  let created = 0;
  globalThis.fetch = async (url, options) => {
    assert.ok(String(url).startsWith('https://api.razorpay.com/v1/'));
    assert.ok(options.headers.Authorization.startsWith('Basic '));
    if (String(url).endsWith('/orders')) {
      const body = JSON.parse(options.body);
      const order = { id: 'order_fixture' + (++created), ...body };
      providerOrders.set(order.id, order);
      return Response.json(order);
    }
    const payment = payments.get(String(url).split('/').at(-1));
    return Response.json(payment ?? { error: 'missing' }, { status: payment ? 200 : 404 });
  };
  try {
    await initializeDatabase(DB);
    assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM bagabay_schema WHERE version = 2').get().n, 1);
    await initializeDatabase(DB);
    const product = (await readCatalog(DB))[0];
    const square = (await readCatalog(DB)).find(p => p.canvasFamily === 'square');
    const supplierItem = { productId: square.id, size: '36x36-floater-gold', quantity: 1 };
    const cart = [{ productId: product.id, size: '20x30', quantity: 1 }, supplierItem];
    const checkoutBody = { items: cart, shippingAddress: address, gateway: 'Prepaid', source: 'Instagram', totalInr: 1 };
    const nonce = crypto.randomUUID();
    const headers = { 'Idempotency-Key': nonce };
    assert.equal((await request(env, '/api/orders', { ...checkoutBody, gateway: 'COD' }, headers)).status, 400);
    assert.equal((await request(env, '/api/orders', checkoutBody, headers)).status, 400);
    await writeCatalogOverride(DB, product.id, {
      ...product,
      variants: { ...product.variants, '20x30': { ...product.variants['20x30'], inStock: true, qikinkSku: 'v-ExactCaseSavedDesignABC123456789' } },
    });
    const result = await request(env, '/api/orders', checkoutBody, headers);
    assert.equal(result.status, 200);
    const { checkout } = await result.json();
    // 20 × 30 stretched (₹4,095) and a 36 × 36 gold floater (₹29,803, the list price that 30% off brings to ₹20,862).
    assert.equal(checkout.amount, 3389800);
    assert.equal(checkout.mode, 'live');
    assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
    assert.equal(JSON.stringify(checkout).includes(secret), false);
    assert.equal((await (await request(env, '/api/orders', checkoutBody, headers)).json()).checkout.id, checkout.id);
    assert.equal(created, 1);
    assert.equal((await request(env, '/api/orders', { ...checkoutBody, items: [{ ...cart[0], quantity: 2 }] }, headers)).status, 409);
    assert.equal((await request(env, '/api/orders', checkoutBody, { ...headers, Origin: 'https://evil.example' })).status, 403);

    const paymentId = 'pay_fixture1';
    const callback = {
      checkoutId: checkout.id, razorpay_order_id: checkout.razorpayOrderId, razorpay_payment_id: paymentId,
      razorpay_signature: sign(checkout.razorpayOrderId + '|' + paymentId),
    };
    const verify = (body = callback, head = headers) => request(env, '/api/payments/verify', body, head);
    assert.equal((await verify({ ...callback, razorpay_signature: '0'.repeat(64) })).status, 400);
    assert.equal((await verify(callback, { 'Idempotency-Key': crypto.randomUUID() })).status, 404);
    const payment = {
      id: paymentId, order_id: checkout.razorpayOrderId, amount: checkout.amount, currency: 'INR',
      status: 'authorized', captured: false,
    };
    payments.set(paymentId, { ...payment, amount: 1 });
    assert.equal((await verify()).status, 400);
    payments.set(paymentId, payment);
    assert.equal((await verify()).status, 202);
    assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
    payment.status = 'captured';
    payment.captured = true;
    const event = { event: 'payment.captured', payload: { payment: { entity: payment } } };
    const hook = () => request(env, '/api/payments/razorpay/webhook', event, {
      'X-Razorpay-Signature': sign(JSON.stringify(event), webhookSecret),
    });
    const both = await Promise.all([verify(), hook()]);
    assert.deepEqual(both.map(res => res.status), [200, 200]);
    const order = (await both[0].json()).order;
    assert.equal(order.paymentStatus, 'paid');
    assert.equal(order.razorpayPaymentId, paymentId);
    assert.equal(order.isTest, false);
    assert.equal(order.gateway, 'Prepaid');
    const storedOrder = JSON.parse(DB.db.prepare('SELECT payload FROM orders WHERE id = ?').get(order.id).payload);
    assert.equal(storedOrder.source, 'Instagram');
    assert.equal(order.source, undefined);
    assert.equal(storedOrder.items[1].fulfillmentProvider, 'supplier');
    assert.equal(order.items[1].fulfillmentProvider, undefined);
    assert.equal(order.items[0].sku, undefined);
    assert.equal(order.items[0].internalSku, undefined);
    assert.deepEqual(order.shippingAddress, { firstName: address.firstName });
    assert.equal(order.items[1].variantLabel, '36 × 36 in · Floater frame · Gold');
    assert.equal(storedOrder.items[0].sku, 'v-ExactCaseSavedDesignABC123456789');
    assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 1);
    assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM notifications').get().n, 1);
    assert.equal((await hook()).status, 200);
    assert.equal((await verify()).status, 200);
    const replay = await (await request(env, '/api/orders', checkoutBody, headers)).json();
    assert.deepEqual(replay.order, order);
    assert.equal(created, 1);
    assert.equal((await request(env, '/api/payments/razorpay/webhook', event, { 'X-Razorpay-Signature': '0'.repeat(64) })).status, 400);

    const secondKey = { 'Idempotency-Key': crypto.randomUUID() };
    const supplierBody = { ...checkoutBody, items: [supplierItem] };
    const second = (await (await request(env, '/api/orders', supplierBody, secondKey)).json()).checkout;
    const secondPayment = { ...payment, id: 'pay_fixture2', order_id: second.razorpayOrderId, amount: second.amount };
    payments.set(secondPayment.id, secondPayment);
    const event2 = { event: 'payment.captured', payload: { payment: { entity: secondPayment } } };
    const secondHook = await request(env, '/api/payments/razorpay/webhook', event2, {
      'X-Razorpay-Signature': sign(JSON.stringify(event2), webhookSecret),
    });
    assert.equal(secondHook.status, 200);
    assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 2);
    assert.equal((await (await request(env, '/api/orders', supplierBody, secondKey)).json()).paid, true);

    env.RAZORPAY_MODE = 'test';
    assert.equal((await (await request(env, '/api/checkout/status')).json()).enabled, false);
    assert.equal((await request(env, '/api/orders', checkoutBody, { 'Idempotency-Key': crypto.randomUUID() })).status, 503);
    env.RAZORPAY_MODE = 'live';
    env.CHECKOUT_ENABLED = 'false';
    assert.equal((await (await request(env, '/api/checkout/status')).json()).enabled, false);
  } finally {
    globalThis.fetch = originalFetch;
    DB.db.close();
  }
});

test('ambiguous order creation cannot create a second provider order on retry', async () => {
  const DB = new SQLiteBinding();
  const env = {
    DB, CHECKOUT_ENABLED: 'true', RAZORPAY_MODE: 'live', RAZORPAY_KEY_ID: 'rzp_live_fixture', RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    API_RATE_LIMIT: { limit: async () => ({ success: true }) },
  };
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('Provider timeout'); };
  try {
    await initializeDatabase(DB);
    const p = (await readCatalog(DB))[0];
    await writeCatalogOverride(DB, p.id, { ...p, variants: {
      ...p.variants, '20x30': { ...p.variants['20x30'], inStock: true, qikinkSku: 'v-PreparedProductABC123456789' },
    } });
    const body = { items: [{ productId: p.id, size: '20x30', quantity: 1 }], shippingAddress: address, gateway: 'Prepaid' };
    const headers = { 'Idempotency-Key': crypto.randomUUID() };
    assert.equal((await request(env, '/api/orders', body, headers)).status, 503);
    assert.equal((await request(env, '/api/orders', body, headers)).status, 409);
    assert.equal(calls, 1);
    assert.equal(DB.db.prepare('SELECT state FROM payment_checkouts').get().state, 'review');
  } finally {
    globalThis.fetch = originalFetch;
    DB.db.close();
  }
});

test('checkout fails closed with missing, test, or mismatched live credentials', async () => {
  const DB = new SQLiteBinding();
  const env = {
    DB, CHECKOUT_ENABLED: 'true', RAZORPAY_MODE: 'test',
    RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: secret,
    RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    API_RATE_LIMIT: { limit: async () => ({ success: true }) },
  };
  try {
    await initializeDatabase(DB);
    const product = (await readCatalog(DB))[0];
    const body = { items: [{ productId: product.id, size: '20x30', quantity: 1 }], shippingAddress: address, gateway: 'Prepaid' };
    for (const changes of [
      {},
      { RAZORPAY_MODE: 'live' },
      { RAZORPAY_MODE: undefined, RAZORPAY_KEY_ID: 'rzp_live_fixture' },
      { RAZORPAY_MODE: 'live', RAZORPAY_KEY_ID: 'rzp_live_fixture', RAZORPAY_WEBHOOK_SECRET: undefined },
    ]) {
      Object.assign(env, changes);
      const status = await (await request(env, '/api/checkout/status')).json();
      assert.equal(status.enabled, false);
      assert.equal(status.mode, 'live');
      assert.equal((await request(env, '/api/orders', body, { 'Idempotency-Key': crypto.randomUUID() })).status, 503);
    }
  } finally {
    DB.db.close();
  }
});
