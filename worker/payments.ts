import { publicReceipt } from '../server/publicData';
import { Buffer } from 'node:buffer';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { CartItem, Order, ShippingAddress } from '../src/types/commerce';
import { calculateOrderTotals } from '../src/utils/commerceRules';
import { normaliseCode } from '../src/catalog/coupons';
import { readCatalog, readOrder, type Database, type StoredOrder } from './database';
import { findCoupon, readPricing, readSite, redemptionStatement } from './store';
import { validChannel } from '../src/utils/source';
import { ApiError, json, readBody, readText } from './http';

export interface PaymentEnv {
  DB: Database;
  CHECKOUT_ENABLED?: string;
  RAZORPAY_MODE?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
}

interface PaymentSettings {
  keyId: string;
  keySecret: string;
  mode: 'live';
}

interface CheckoutRow {
  id: string;
  request_key: string;
  request_hash: string;
  mode: 'test' | 'live';
  key_id: string;
  razorpay_order_id: string | null;
  payment_id: string | null;
  state: 'creating' | 'pending' | 'paid' | 'review';
  order_payload: string;
}

interface ProviderPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const providerId = (value: unknown, prefix: string): value is string =>
  typeof value === 'string' && new RegExp('^' + prefix + '_[A-Za-z0-9]{1,80}$').test(value);

export function paymentSettings(env: PaymentEnv): PaymentSettings | null {
  const mode = env.RAZORPAY_MODE;
  const keyId = env.RAZORPAY_KEY_ID?.trim() ?? '';
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() ?? '';
  if (mode !== 'live' || !keySecret || !env.RAZORPAY_WEBHOOK_SECRET?.trim()
    || !/^rzp_live_[A-Za-z0-9]+$/.test(keyId)) return null;
  return { mode, keyId, keySecret };
}

export function checkoutStatus(env: PaymentEnv) {
  const settings = paymentSettings(env);
  return {
    enabled: env.CHECKOUT_ENABLED === 'true' && settings !== null,
    codOnly: false,
    onlineOnly: true,
    mode: 'live' as const,
  };
}

function requireSettings(env: PaymentEnv): PaymentSettings {
  const settings = paymentSettings(env);
  if (!settings) throw new ApiError(503, 'Online payments are temporarily unavailable.');
  return settings;
}

function requestKey(request: Request, settings: PaymentSettings): string {
  const key = request.headers.get('Idempotency-Key') ?? '';
  if (!uuidPattern.test(key)) throw new ApiError(400, 'A valid checkout request ID is required.');
  return hash(settings.mode + ':' + settings.keyId + ':' + key);
}

async function providerRequest<T>(settings: PaymentSettings, path: string, body?: object): Promise<T> {
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + Buffer.from(settings.keyId + ':' + settings.keySecret).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new ApiError(502, 'Razorpay could not process this request. Please try again shortly.');
  return response.json() as Promise<T>;
}

async function checkoutResponse(env: PaymentEnv, row: CheckoutRow): Promise<Response> {
  if (row.mode !== 'live') throw new ApiError(409, 'This payment belongs to an earlier test environment.');
  if (row.state === 'paid') {
    const saved = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(row.id).first<StoredOrder>();
    if (!saved) throw new ApiError(503, 'Payment confirmation is being saved. Please try again.');
    return json({ paid: true, order: publicReceipt(readOrder(saved)) });
  }
  if (row.state !== 'pending' || !row.razorpay_order_id) {
    throw new ApiError(409, 'This payment request needs review. Contact support before starting another payment.');
  }
  const draft = JSON.parse(row.order_payload) as Order;
  return json({
    checkout: {
      id: row.id, razorpayOrderId: row.razorpay_order_id, keyId: row.key_id,
      amount: draft.totalInr * 100, currency: 'INR', mode: row.mode,
    },
  });
}

export async function createPaymentCheckout(
  env: PaymentEnv, request: Request, cart: CartItem[], address: ShippingAddress, couponCode?: unknown, source?: unknown,
): Promise<Response> {
  const settings = requireSettings(env);
  if (env.CHECKOUT_ENABLED !== 'true') throw new ApiError(503, 'Online ordering is temporarily unavailable.');
  const key = requestKey(request, settings);
  const code = normaliseCode(couponCode);
  const requestHash = hash(JSON.stringify(code ? [cart, address, code] : [cart, address]));
  const find = () => env.DB.prepare('SELECT * FROM payment_checkouts WHERE request_key = ?').bind(key).first<CheckoutRow>();
  const previous = await find();
  if (previous) {
    if (previous.request_hash !== requestHash) throw new ApiError(409, 'This checkout request was already used for different details.');
    return checkoutResponse(env, previous);
  }

  let pricing: ReturnType<typeof calculateOrderTotals>;
  try {
    const coupon = code ? await findCoupon(env.DB, code) : null;
    if (code && !coupon) throw new Error('The code ' + code + ' is not valid.');
    const [products, rules, site] = await Promise.all([readCatalog(env.DB), readPricing(env.DB), readSite(env.DB)]);
    pricing = calculateOrderTotals(cart, products, { rules, coupon, shipping: site.shipping });
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : 'Check the products in your bag.');
  }
  if (pricing.items.some(item => item.fulfillmentProvider !== 'supplier' && !/^v-[A-Za-z0-9_-]{1,126}$/.test(item.sku))) {
    throw new ApiError(400, 'A selected artwork size is still being prepared for fulfillment. Please choose another size.');
  }
  const draft: Order = {
    id: crypto.randomUUID(),
    ...(validChannel(source) ? { source } : {}),
    orderNumber: 'BB' + randomBytes(6).toString('hex').toUpperCase(),
    createdAt: new Date().toISOString(),
    gateway: 'Prepaid', status: 'pending', isTest: false,
    items: pricing.items, subtotalInr: pricing.subtotalInr, discountInr: pricing.discountInr,
    shippingInr: pricing.shippingInr, totalInr: pricing.totalInr, shippingAddress: address,
    ...(pricing.couponCode ? { couponCode: pricing.couponCode } : {}),
    qikinkSyncState: 'not_synced', paymentProvider: 'razorpay', paymentStatus: 'pending',
  };
  const inserted = await env.DB.prepare('INSERT OR IGNORE INTO payment_checkouts '
    + '(id, request_key, request_hash, mode, key_id, state, order_payload, created_at) '
    + "VALUES (?, ?, ?, ?, ?, 'creating', ?, ?)")
    .bind(draft.id, key, requestHash, settings.mode, settings.keyId, JSON.stringify(draft), draft.createdAt).run();
  if (inserted.meta.changes !== 1) {
    const concurrent = await find();
    if (!concurrent || concurrent.request_hash !== requestHash) throw new ApiError(409, 'This checkout request has changed.');
    return checkoutResponse(env, concurrent);
  }

  try {
    const providerOrder = await providerRequest<{ id: string; amount: number; currency: string; receipt: string }>(
      settings, 'orders', {
        amount: draft.totalInr * 100, currency: 'INR', receipt: draft.orderNumber,
        notes: { bagabay_checkout_id: draft.id }, partial_payment: false,
      },
    );
    if (!providerId(providerOrder.id, 'order') || providerOrder.amount !== draft.totalInr * 100
      || providerOrder.currency !== 'INR' || providerOrder.receipt !== draft.orderNumber) {
      throw new ApiError(502, 'Could not confirm the Razorpay order details.');
    }
    await env.DB.prepare("UPDATE payment_checkouts SET razorpay_order_id = ?, state = 'pending' "
      + "WHERE id = ? AND state = 'creating'").bind(providerOrder.id, draft.id).run();
  } catch (error) {
    // A timed-out request may already have created an order. Retrying must not create another.
    await env.DB.prepare("UPDATE payment_checkouts SET state = 'review' WHERE id = ? AND state = 'creating'")
      .bind(draft.id).run();
    throw error;
  }
  const saved = await find();
  if (!saved) throw new ApiError(503, 'Could not save the payment request.');
  return checkoutResponse(env, saved);
}

function validSignature(message: string, signature: unknown, secret: string): boolean {
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(message).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

async function finalizePayment(env: PaymentEnv, row: CheckoutRow, payment: ProviderPayment): Promise<Response> {
  const draft = JSON.parse(row.order_payload) as Order;
  if (row.mode !== 'live' || draft.isTest) throw new ApiError(409, 'Only live payments can create orders.');
  if (payment.order_id !== row.razorpay_order_id || payment.amount !== draft.totalInr * 100
    || payment.currency !== 'INR') throw new ApiError(400, 'The payment does not match this order.');
  if (row.payment_id && row.payment_id !== payment.id) throw new ApiError(409, 'This order already has a different payment.');
  if (payment.status !== 'captured' || payment.captured !== true) {
    return json({ paid: false, pending: true, message: 'Your payment is awaiting confirmation.' }, 202);
  }
  if (row.state === 'paid') return checkoutResponse(env, row);
  if (row.state !== 'pending') throw new ApiError(409, 'This payment request needs review.');

  const paidAt = new Date().toISOString();
  const paid: Order = {
    ...draft, paymentStatus: 'paid', razorpayOrderId: payment.order_id,
    razorpayPaymentId: payment.id, paidAt,
  };
  const notice = {
    id: 'payment-' + row.id, type: 'new_order', title: 'Paid order #' + paid.orderNumber,
    message: 'Online payment confirmed. Ready for fulfillment review.',
    orderId: paid.id, orderNumber: paid.orderNumber, createdAt: paidAt, read: false,
  };
  await env.DB.batch([
    env.DB.prepare("UPDATE payment_checkouts SET state = 'paid', payment_id = ? "
      + "WHERE id = ? AND state = 'pending' AND (payment_id IS NULL OR payment_id = ?)")
      .bind(payment.id, row.id, payment.id),
    env.DB.prepare('INSERT OR IGNORE INTO orders '
      + '(id, order_number, request_key, request_hash, created_at, is_test, payload) '
      + "SELECT ?, ?, ?, ?, ?, ?, ? FROM payment_checkouts WHERE id = ? AND state = 'paid' AND payment_id = ?")
      .bind(paid.id, paid.orderNumber, 'razorpay:' + row.id,
        row.request_hash, paid.createdAt, Number(paid.isTest), JSON.stringify(paid), row.id, payment.id),
    env.DB.prepare('INSERT OR IGNORE INTO notifications (id, created_at, payload) '
      + "SELECT ?, ?, ? FROM orders WHERE id = ? AND json_extract(payload, '$.razorpayPaymentId') = ?")
      .bind(notice.id, notice.createdAt, JSON.stringify(notice), row.id, payment.id),
    redemptionStatement(env.DB, paid.id, payment.id),
  ]);
  const saved = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(paid.id).first<StoredOrder>();
  if (!saved) throw new ApiError(503, 'Payment confirmation is being saved. Please try again.');
  const confirmed = readOrder(saved);
  if (confirmed.razorpayPaymentId !== payment.id) throw new ApiError(409, 'This order already has a different payment.');
  return json({ paid: true, order: publicReceipt(confirmed) });
}

export async function verifyPayment(env: PaymentEnv, request: Request): Promise<Response> {
  const settings = requireSettings(env);
  const body = await readBody<{
    checkoutId?: string; razorpay_order_id?: string; razorpay_payment_id?: string; razorpay_signature?: string;
  }>(request);
  if (typeof body.checkoutId !== 'string' || !uuidPattern.test(body.checkoutId)
    || !providerId(body.razorpay_payment_id, 'pay')) throw new ApiError(400, 'Invalid payment details.');
  const row = await env.DB.prepare('SELECT * FROM payment_checkouts WHERE id = ? AND request_key = ?')
    .bind(body.checkoutId, requestKey(request, settings)).first<CheckoutRow>();
  if (!row || row.mode !== 'live' || row.key_id !== settings.keyId || row.razorpay_order_id !== body.razorpay_order_id) {
    throw new ApiError(404, 'Payment request not found.');
  }
  if (!validSignature(row.razorpay_order_id + '|' + body.razorpay_payment_id, body.razorpay_signature, settings.keySecret)) {
    throw new ApiError(400, 'Could not verify the payment signature.');
  }
  const payment = await providerRequest<ProviderPayment>(settings, 'payments/' + body.razorpay_payment_id);
  if (payment.id !== body.razorpay_payment_id) throw new ApiError(400, 'Payment details did not match.');
  return finalizePayment(env, row, payment);
}

export async function paymentWebhook(env: PaymentEnv, request: Request): Promise<Response> {
  const secret = env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) throw new ApiError(503, 'Payment notifications are not configured.');
  const raw = await readText(request);
  if (!validSignature(raw, request.headers.get('X-Razorpay-Signature'), secret)) {
    throw new ApiError(400, 'Invalid webhook signature.');
  }
  let event: { event?: string; payload?: { payment?: { entity?: ProviderPayment } } };
  try {
    event = JSON.parse(raw);
  } catch {
    throw new ApiError(400, 'Invalid payment notification.');
  }
  if (event?.event !== 'payment.captured') return json({ ok: true });
  const reported = event.payload?.payment?.entity;
  if (!reported || !providerId(reported.id, 'pay') || !providerId(reported.order_id, 'order')) {
    throw new ApiError(400, 'Invalid payment notification.');
  }
  const settings = requireSettings(env);
  const row = await env.DB.prepare('SELECT * FROM payment_checkouts WHERE razorpay_order_id = ? AND key_id = ?')
    .bind(reported.order_id, settings.keyId).first<CheckoutRow>();
  if (!row || row.mode !== 'live') return json({ ok: true });
  const payment = await providerRequest<ProviderPayment>(settings, 'payments/' + reported.id);
  if (payment.id !== reported.id) throw new ApiError(400, 'Payment details did not match.');
  const confirmed = await finalizePayment(env, row, payment);
  if (confirmed.status === 202) throw new ApiError(503, 'Payment capture is still being confirmed.');
  return json({ ok: true });
}
