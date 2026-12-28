import { syncTracking, trackingAction, withStage } from './tracking';
import { ApiError, json, readBody } from './http';
import { htmlRedirectTarget, isAssetPath, secureRedirectTarget } from './canonical';
import { isWishPath, wishPage } from './wish';
import { film, isFilm } from './film';
import { renderSeoHtml } from './seo';
import { buildLlmsTxt, buildSitemap, pageSeo, SITE_URL } from '../src/utils/seo';
import { quote } from './checkout';
import { codeClash, saveProduct, storeAdmin } from './admin';
import { dailyBackup, publicOffers, readSite } from './store';
import { publicCatalog } from '../server/publicData';
import { dashboardOrder, dashboardReply, deliveryDetails } from '../server/adminDashboard';
import { canReadAdminAsset, login, logout, sessionActor } from './session';
import { assetKind, imageNavigation, offsiteImage, protectedAsset } from './assets';
import { applySiteContent } from '../src/data/applySite';
import { checkoutStatus, createPaymentCheckout, paymentWebhook, verifyPayment, type PaymentEnv } from './payments';
import { Buffer } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import type { AdminNotification, CartItem, Order, OrderStatus, ShippingAddress } from '../src/types/commerce';
import { clearInterruptedFiles, customerList, profileApi, syncCustomers } from './customers';
import { buildQikinkOrderPayload, validateSafeImageUrl, validateShippingAddress } from '../src/utils/commerceRules';
import { sanitizeEmail, sanitizePhone, sanitizePinCode, sanitizeText } from '../src/utils/sanitize';
import { parseProductBody } from '../server/product';
import { dispatchOrderToQikink, getQikinkStatusSummary, testQikinkConnection } from '../server/qikink';
import { verifyImageMagicBytes, verifyOrderOwnership } from '../server/security';
import { initializeDatabase, notificationStatement, readCatalog, readOrder, readRawCatalog, type Database, type StoredOrder } from './database';

interface StoredArtwork {
  body?: ReadableStream;
  httpEtag: string;
  size: number;
}

interface ArtworkBucket {
  put(key: string, bytes: Uint8Array, options: { ssecKey?: string; httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string, options?: { ssecKey: string }): Promise<StoredArtwork | null>;
  delete(key: string): Promise<void>;
  head(key: string): Promise<StoredArtwork | null>;
}

import { activationDate, commerceMetrics, sendOrderEmail, verifiedCatalogMapping, type OperationsEnv } from './operations';

import { analyticsConfig, integrationApi, syncShipping, type IntegrationEnv } from './integrations';
interface Env extends PaymentEnv, OperationsEnv, IntegrationEnv {
  DB: Database;
  ARTWORK_MEDIA?: ArtworkBucket;
  ASSETS: { fetch(request: Request): Promise<Response> };
  API_RATE_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ADMIN_PASSWORD?: string;
  ADMIN_STAFF_PASSWORD?: string;
  CHECKOUT_ENABLED?: string;
  QIKINK_LIVE_CLIENT_ID?: string;
  QIKINK_LIVE_CLIENT_SECRET?: string;
}

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_UPLOAD_JSON_BYTES = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 1024;
const IMAGE_CONTENT_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
} as const;
const ORDER_STATUSES: OrderStatus[] = ['pending', 'synced_to_qikink', 'in_production', 'ready_to_dispatch', 'shipped', 'delivered', 'cancelled'];
const NOT_FOUND_HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Page not found | Baga Bay</title><meta name="robots" content="noindex, follow"><meta name="description" content="This page has moved or is no longer here."><style>body{margin:0;min-height:100svh;display:grid;place-content:center;gap:16px;padding:24px;text-align:center;background:#e9e2d4;color:#302925;font:16px/1.6 system-ui,sans-serif}h1{margin:0;font:500 44px/1.05 Georgia,serif}p{margin:0}a{color:inherit;text-underline-offset:4px}</style></head><body><h1>This wall is empty</h1><p>The page you were looking for has moved or is no longer here.</p><p><a href="/shop">See all canvases</a></p></body></html>';

// Cloudflare Pages answers a missing file with the SPA shell, which carries no
// canonical of its own. Every /page.html or /missing.png would then be a
// duplicate page Search Console reports as "Duplicate without user-selected
// canonical", so file paths that are not real assets get a real 404 instead.
function notFoundResponse(method: string): Response {
  return new Response(method === 'HEAD' ? null : NOT_FOUND_HTML, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex, follow' },
  });
}
function notification(order: Order, type: AdminNotification['type'], title: string, message: string): AdminNotification {
  return {
    id: crypto.randomUUID(), type, title, message, orderId: order.id, orderNumber: order.orderNumber,
    createdAt: new Date().toISOString(), read: false,
  };
}

function normalizeAddress(input: Partial<ShippingAddress> | undefined): ShippingAddress {
  const clean = {
    firstName: sanitizeText(input?.firstName, 60), lastName: sanitizeText(input?.lastName, 60),
    email: sanitizeEmail(input?.email), phone: sanitizePhone(input?.phone),
    address1: sanitizeText(input?.address1, 160), address2: sanitizeText(input?.address2, 120),
    city: sanitizeText(input?.city, 80), province: sanitizeText(input?.province, 80),
    zip: sanitizePinCode(input?.zip), countryCode: 'IN',
  };
  const error = validateShippingAddress(clean);
  if (error) throw new ApiError(400, error);
  return clean;
}

async function lookupOrder(db: Database, request: Request): Promise<Response> {
  const { orderNumber, contact } = await readBody<{ orderNumber?: unknown; contact?: unknown }>(request);
  const code = sanitizeText(orderNumber, 30).toUpperCase();
  if (!code || typeof contact !== 'string' || !contact.trim()) {
    throw new ApiError(400, 'Enter your order number and the email or mobile number used at checkout.');
  }
  const row = await db.prepare('SELECT * FROM orders WHERE order_number = ? AND is_test = 0').bind(code).first<StoredOrder>();
  const order = row && readOrder(row);
  if (!order || !verifyOrderOwnership(order.shippingAddress.email, order.shippingAddress.phone, contact)) {
    throw new ApiError(404, 'No matching order found. Check your order number and checkout email or mobile number.');
  }
  return json({
    orderNumber: order.orderNumber, status: order.status, createdAt: order.createdAt,
    totalInr: order.totalInr, gateway: order.gateway, paymentStatus: order.paymentStatus,
    shipment: order.shipment,
    stageEvents: order.stageEvents?.map(({status,at}) => ({status,at})),
    items: order.items.map(({ title, size, quantity }) => ({ title, size, quantity })),
  });
}

function qikinkSummary(env: Env) {
  return {
    ...getQikinkStatusSummary(Boolean(activationDate(env.QIKINK_AUTO_DISPATCH_AFTER)), 'live', env),
  };
}

async function dashboard(env: Env, previous: string | null): Promise<Response> {
  const db = env.DB;
  const [products, rows, notifications, open] = await Promise.all([
    readCatalog(db),
    db.prepare('SELECT payload, is_test FROM orders ORDER BY created_at DESC, id DESC').all<Pick<StoredOrder, 'payload' | 'is_test'>>(),
    db.prepare('SELECT payload, is_read, (SELECT COUNT(*) FROM notifications WHERE is_read = 0) AS unread FROM notifications ORDER BY created_at DESC, id DESC LIMIT 30')
      .all<{ payload: string; is_read: number; unread: number }>(),
    // Pending checkouts need only the basket and total, never the shopper's address.
    db.prepare("SELECT id, mode, state, razorpay_order_id, created_at, json_remove(order_payload, '$.shippingAddress') AS order_payload FROM payment_checkouts WHERE state != 'paid' ORDER BY created_at DESC, id DESC LIMIT 200")
      .all<{ id: string; mode: string; state: string; razorpay_order_id: string | null; created_at: string; order_payload: string }>(),
  ]);
  const orders = rows.results.map(row => dashboardOrder(readOrder(row)));
  const customerOrders = orders.filter((order) => !order.isTest);
  const contacts = await customerList(db, customerOrders).catch(() => {
    console.error('Customer profile refresh failed');
    return { customers: [], customerSyncError: true };
  });
  const reply = dashboardReply({
    metrics: {
      ...commerceMetrics(customerOrders),
      totalOrders: customerOrders.length,
      pendingFulfillmentCount: customerOrders.filter((o) => o.status === 'pending').length,
      syncedCount: orders.filter((o) => o.qikinkSyncState === 'synced_live').length,
      activeProductsCount: products.filter((p) => p.status === 'active').length,
      inHousePercent: products.length ? Math.round(products.filter((p) => p.isInHouseExclusive).length / products.length * 100) : 0,
      unreadNotifications: notifications.results[0]?.unread ?? 0,
    },
    products, orders, ...contacts, qikink: qikinkSummary(env),
    paymentsLive: checkoutStatus(env).enabled && checkoutStatus(env).mode === 'live',
    openPayments: open.results.map((row) => {
      const draft = JSON.parse(row.order_payload) as Order;
      return { id: row.id, orderNumber: draft.orderNumber, createdAt: row.created_at, state: row.state, live: row.mode === 'live', totalInr: draft.totalInr, razorpayOrderId: row.razorpay_order_id,
        items: draft.items.map(({ title, size, quantity, imageUrl }) => ({ title, size, quantity, imageUrl })) };
    }),
    notifications: notifications.results.map((row) => ({ ...JSON.parse(row.payload) as AdminNotification, read: Boolean(row.is_read) })),
  }, previous);
  return new Response(reply.body, { status: reply.status, headers: reply.headers });
}

async function syncLiveOrder(row: StoredOrder, order: Order, env: Env): Promise<Response> {
  if (row.is_test !== 0 || order.isTest || order.paymentProvider !== 'razorpay'
    || order.paymentStatus !== 'paid' || order.gateway !== 'Prepaid' || order.status !== 'pending'
    || env.RAZORPAY_MODE !== 'live' || !qikinkSummary(env).configured) {
    throw new ApiError(409, 'Only verified paid live orders can be sent to Qikink Live.');
  }
  if (row.dispatch_state === 'done') {
    return json({ ok: true, order, message: 'This order was already sent to Qikink.' });
  }
  if (row.dispatch_state !== 'ready') {
    throw new ApiError(409, 'Check this order in Qikink before attempting another dispatch.');
  }
  const qikinkItems = order.items.filter(item => item.fulfillmentProvider !== 'supplier');
  if (!qikinkItems.length) throw new ApiError(409, 'Fulfill this order with the canvas supplier.');
  if (!order.razorpayOrderId || !order.razorpayPaymentId
    || qikinkItems.some((item) => !/^v-[A-Za-z0-9_-]{1,126}$/.test(item.sku))) {
    throw new ApiError(409, 'Check the verified payment and live Qikink SKUs before dispatch.');
  }
  const db = env.DB;
  const payment = await db.prepare(
    "SELECT id, mode, state, razorpay_order_id, payment_id FROM payment_checkouts WHERE id = ?"
  ).bind(order.id).first<{ id: string; mode: string; state: string; razorpay_order_id: string; payment_id: string }>();
  if (!payment || payment.mode !== 'live' || payment.state !== 'paid'
    || payment.razorpay_order_id !== order.razorpayOrderId || payment.payment_id !== order.razorpayPaymentId) {
    throw new ApiError(409, 'Razorpay live payment verification is required before dispatch.');
  }
  const claimed = await db.prepare(`UPDATE orders SET dispatch_state = 'sending'
    WHERE id = ? AND is_test = 0 AND dispatch_state = 'ready'
      AND json_extract(payload, '$.status') = 'pending'
      AND json_extract(payload, '$.paymentStatus') = 'paid'`)
    .bind(order.id).run();
  if (claimed.meta.changes !== 1) {
    throw new ApiError(409, 'Check the order in Qikink before attempting another dispatch.');
  }
  const result = await dispatchOrderToQikink(order, 'live', false, env);
  const updated: Order = {
    ...order, qikinkSyncState: result.syncState, qikinkLastResponse: result.message,
    ...(result.ok ? {
      status: qikinkItems.length === order.items.length ? 'synced_to_qikink' : order.status, qikinkOrderId: result.qikinkOrderId, qikinkSyncedAt: new Date().toISOString(),
    } : {}),
  };
  const update = db.prepare("UPDATE orders SET payload = ?, dispatch_state = ? WHERE id = ? AND dispatch_state = 'sending'")
    .bind(JSON.stringify(updated), result.ok ? 'done' : result.uncertain ? 'review' : 'ready', order.id);
  const notice = notification(order, result.ok ? 'qikink_sync' : 'qikink_error',
    `Qikink Live #${order.orderNumber}`, result.message);
  await db.batch([update, notificationStatement(db, notice)]);
  return json({ ok: result.ok, order: updated, message: result.message }, result.ok ? 200 : 502);
}

async function uploadArtwork(request: Request, env: Env): Promise<Response> {
  const bucket = env.ARTWORK_MEDIA;
  if (!bucket) throw new ApiError(503, 'Artwork storage is unavailable.');

  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const limit = await env.API_RATE_LIMIT.limit({ key: 'admin-upload:' + ip });
  if (!limit.success) {
    return json({ error: 'Too many uploads. Try again in a minute.' }, 429, { 'Retry-After': '60' });
  }

  const { dataUrl } = await readBody<{ dataUrl?: unknown }>(request, MAX_UPLOAD_JSON_BYTES);
  const match = typeof dataUrl === 'string'
    ? /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl)
    : null;
  if (!match) throw new ApiError(400, 'Please upload a valid PNG, JPG, or WEBP image.');

  const extension = (match[1] === 'jpeg' ? 'jpg' : match[1]) as keyof typeof IMAGE_CONTENT_TYPES;
  const contentType = IMAGE_CONTENT_TYPES[extension];
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > MAX_IMAGE_BYTES) throw new ApiError(413, 'Image file must be 6 MB or less.');
  if (!verifyImageMagicBytes(bytes, contentType)) {
    throw new ApiError(400, 'Uploaded file does not match a valid PNG, JPG, or WEBP image.');
  }

  const key = 'artwork-' + randomBytes(16).toString('hex') + '.' + extension;
  await bucket.put(key, bytes, { httpMetadata: { contentType } });
  return json({ url: '/uploads/' + key }, 201);
}

async function serveArtwork(
  method: string,
  key: string,
  extension: keyof typeof IMAGE_CONTENT_TYPES,
  bucket?: ArtworkBucket,
): Promise<Response> {
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const object = method === 'HEAD' ? await bucket?.head(key) : await bucket?.get(key);
  if (!object) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });

  return new Response(object.body ?? null, {
    headers: {
      'Content-Type': IMAGE_CONTENT_TYPES[extension],
      'Content-Length': String(object.size),
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: object.httpEtag,
    },
  });
}

async function handleAdminApi(request: Request, path: string, env: Env): Promise<Response> {
  const db = env.DB;
  const method = request.method;
  if (method === 'POST' && path === '/api/admin/login') return login(request, env);
  if (method === 'POST' && path === '/api/admin/logout') return logout(request, env);
  const actor = await sessionActor(request, env);
  if (method === 'GET' && path === '/api/admin/auth-status') {
    return json({ authenticated: Boolean(actor), role: actor?.role ?? null, needsBootstrap: false, envManaged: true });
  }
  if (!actor) throw new ApiError(401, 'Sign in to the BagaBay Admin CRM.');
  if (method === 'GET' && path === '/api/admin/dashboard') return dashboard(env, request.headers.get('If-None-Match'));
  if (path.startsWith('/api/admin/customers/')) return profileApi(request, path, env, actor);
  if (path === '/api/admin/integrations') return integrationApi(request, env, actor);
  const store = await storeAdmin(request, path, db, actor);
  if (store) return store;
  if (method === 'POST' && path === '/api/admin/upload') { if (actor.role !== 'owner') throw new ApiError(403, 'Only the owner account can upload images.'); return uploadArtwork(request, env); }
  if (method === 'POST' && path === '/api/admin/qikink/test') {
    const { environment } = await readBody<{ environment?: unknown }>(request);
    if (environment !== undefined && environment !== 'live') {
      throw new ApiError(400, 'Only live credentials can be tested.');
    }
    return json(await testQikinkConnection('live', env));
  }
  if (method === 'POST' && path === '/api/admin/notifications/read') {
    const id = sanitizeText((await readBody<{ id?: unknown }>(request)).id, 80);
    const statement = id
      ? db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND is_read = 0').bind(id)
      : db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0');
    await statement.run();
    return json({ ok: true });
  }

  const productPath = path.match(/^\/api\/admin\/products(?:\/([a-z0-9-]+))?$/i);
  if (productPath && ['POST', 'PUT', 'DELETE'].includes(method)) {
    if (actor.role !== 'owner') throw new ApiError(403, 'Only the owner account can change artworks.');
    const id = productPath[1];
    if ((method === 'POST') === Boolean(id)) throw new ApiError(405, 'This product method is unavailable.');
    const catalog = await readRawCatalog(db);
    const existing = id ? catalog.find((product) => product.id === id) : undefined;
    if (id && !existing) throw new ApiError(404, 'Product not found.');
    if (method === 'DELETE') {
      await saveProduct(db, null, id, actor, 'Deleted ' + existing!.title);
      return json({ ok: true });
    }
    const product = parseProductBody(await readBody<Record<string, unknown>>(request, 200 * 1024), existing);
    if ('error' in product) throw new ApiError(400, product.error);
    const clash = codeClash(product, catalog);
    if (clash) throw new ApiError(409, clash);
    const saved = { ...product, updatedAt: new Date().toISOString() };
    await saveProduct(db, saved, saved.id, actor, (existing ? 'Changed ' : 'Added ') + saved.title);
    return json({ product: saved }, method === 'POST' ? 201 : 200);
  }

  const orderPath = path.match(/^\/api\/admin\/orders\/([a-z0-9-]+)\/(status|qikink-sync|qikink-payload|operations|tracking|delivery)$/i);
  if (orderPath) {
    const [, id, action] = orderPath;
    const row = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<StoredOrder>();
    if (!row) throw new ApiError(404, 'Order not found.');
    const order = readOrder(row);
    if (method === 'GET' && action === 'delivery') return json(deliveryDetails(order));
    if (method === 'GET' && action === 'qikink-payload') return json({ env: 'live', payload: buildQikinkOrderPayload(order, 'live') });
    if (method === 'POST' && action === 'qikink-sync') return syncLiveOrder(row, order, env);
    if (method === 'POST' && action === 'tracking') {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
      if (!(await env.API_RATE_LIMIT.limit({key:'admin-track:'+ip})).success) throw new ApiError(429,'Try again in a minute.');
      return trackingAction(request,env,row,actor);
    }
    if (method === 'PATCH' && action === 'operations') {
      const body = await readBody<{ carrier?: unknown; trackingNumber?: unknown; fulfillmentCostInr?: unknown; paymentFeeInr?: unknown; refundInr?: unknown; otherCostInr?: unknown }>(request);
      const carrier = sanitizeText(body.carrier, 80);
      const trackingNumber = sanitizeText(body.trackingNumber, 100);
      if (Boolean(carrier) !== Boolean(trackingNumber)) throw new ApiError(400, 'Enter both carrier and tracking number, or clear both.');
      const amounts = [body.fulfillmentCostInr, body.paymentFeeInr, body.refundInr, body.otherCostInr];
      const allBlank = amounts.every(v => v === null);
      if (!allBlank && amounts.some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 10000000 || Math.round(v * 100) / 100 !== v)) throw new ApiError(400, 'Enter all four valid costs, or leave all blank.');
      if (!allBlank && Number(body.refundInr) > order.totalInr) throw new ApiError(400, 'Refund cannot exceed paid order value.');
      const finance = allBlank ? null : { fulfillmentCostInr: body.fulfillmentCostInr, paymentFeeInr: body.paymentFeeInr, refundInr: body.refundInr, otherCostInr: body.otherCostInr };
      const shipment = carrier ? { carrier, trackingNumber } : null;
      const changed = await db.prepare("UPDATE orders SET payload = json_set(payload, '$.finance', json(?), '$.shipment', json(?)) WHERE id = ? AND payload=? AND dispatch_state != 'sending'")
        .bind(JSON.stringify(finance), JSON.stringify(shipment), id, row.payload).run();
      if (changed.meta.changes !== 1) throw new ApiError(409, 'This order changed or is being dispatched. Refresh before saving.');
      return json({ ok: true });
    }
    if (method === 'PATCH' && action === 'status') {
      const { status } = await readBody<{ status: OrderStatus }>(request);
      if (!ORDER_STATUSES.includes(status)) throw new ApiError(400, 'Invalid order status.');
      const updated = withStage(order, status, actor.name, new Date().toISOString());
      const changed = await db.prepare("UPDATE orders SET payload=? WHERE id=? AND payload=? AND dispatch_state!='sending'")
        .bind(JSON.stringify(updated),id,row.payload).run();
      if (changed.meta.changes !== 1) throw new ApiError(409, 'This order changed or is being dispatched. Refresh before saving.');
      return json({ order: updated });
    }
  }
  throw new ApiError(404, 'API route not found.');
}

async function runOperations(env: Env): Promise<void> {
  await initializeDatabase(env.DB);
  await dailyBackup(env.DB).catch(() => console.error('Daily backup failed'));
  const since = activationDate(env.QIKINK_AUTO_DISPATCH_AFTER);
  if (since && env.RAZORPAY_MODE === 'live' && qikinkSummary(env).configured) {
    // Preserve the six-hour cancellation window. Existing orders before activation are excluded.
    const cutoff = new Date(Date.now() - 6 * 3600000).toISOString();
    const products = await readCatalog(env.DB);
    const { results } = await env.DB.prepare("SELECT * FROM orders WHERE is_test = 0 AND dispatch_state = 'ready' AND json_extract(payload, '$.status') = 'pending' AND json_extract(payload, '$.paymentStatus') = 'paid' AND json_extract(payload, '$.qikinkSyncState') = 'not_synced' AND json_extract(payload, '$.paidAt') >= ? AND json_extract(payload, '$.paidAt') <= ? AND EXISTS (SELECT 1 FROM json_each(orders.payload, '$.items') line WHERE COALESCE(json_extract(line.value, '$.fulfillmentProvider'), 'qikink') = 'qikink') ORDER BY created_at LIMIT 5").bind(since, cutoff).all<StoredOrder>();
    for (const row of results) {
      const order = readOrder(row);
      if (!verifiedCatalogMapping(order, products)) continue;
      try { await syncLiveOrder(row, order, env); } catch { console.error('Automatic dispatch requires review'); }
    }
  }
  await syncShipping(env).catch(() => console.error('Shiprocket sync needs attention'));
  const emailSince = activationDate(env.ORDER_EMAIL_START_AT);
  if (emailSince && env.RESEND_API_KEY && env.ORDER_EMAIL_FROM) {
    const { results } = await env.DB.prepare("SELECT o.* FROM orders o LEFT JOIN order_email_delivery e ON e.order_id = o.id WHERE o.is_test = 0 AND e.order_id IS NULL AND json_extract(o.payload, '$.paymentProvider') = 'razorpay' AND json_extract(o.payload, '$.paymentStatus') = 'paid' AND json_extract(o.payload, '$.paidAt') >= ? ORDER BY o.created_at LIMIT 10").bind(emailSince).all<StoredOrder>();
    for (const row of results) await sendOrderEmail(env, readOrder(row));
  }
  await syncTracking(env).catch(() => console.error('Tracking sync failed'));
  try {
    await syncCustomers(env.DB);
    if (env.ARTWORK_MEDIA) await clearInterruptedFiles(env.DB, env.ARTWORK_MEDIA);
  } catch { console.error('Customer profile maintenance failed'); }
}

// Sent with every response. No includeSubDomains: HSTS on subdomains that are not served over HTTPS would lock visitors out.
const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};
function withSecurityHeaders(response: Response): Response {
  if (response.status === 101) return response;
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(name)) out.headers.set(name, value);
  return out;
}

export default {
  async scheduled(_event: unknown, env: Env): Promise<void> { await runOperations(env); },
  async fetch(request: Request, env: Env): Promise<Response> { return withSecurityHeaders(await handle(request, env)); },
};

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const secure = secureRedirectTarget(url, request.method);
  if (secure) return Response.redirect(secure, 301);
  const api = path === '/api' || path.startsWith('/api/');
  const admin = /^\/admin(?:\/|$)/i.test(path);
  const adminApi = path === '/api/admin' || path.startsWith('/api/admin/');
  const kind = assetKind(path);
  const artwork = /^\/uploads\/(artwork-[a-f0-9]{32}\.(png|jpg|webp))$/.exec(path);
  try {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (!local && ((api && url.protocol !== 'https:') || ((admin || adminApi || kind === 'crm') && url.origin !== SITE_URL))) {
      return notFoundResponse(request.method);
    }
    if (!api) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      if (path.startsWith('//') || /\/(?:\.|%2e)(?!well-known\/)/i.test(path)) return notFoundResponse(request.method);
      if (isWishPath(path)) return await wishPage(request, url, env.ASSETS) ?? notFoundResponse(request.method);
      if (isFilm(path)) return await film(request, env.ASSETS) ?? notFoundResponse(request.method);
      if (kind === 'image' || artwork) {
        const direct = imageNavigation(request);
        if (offsiteImage(request, url) || (direct && !await canReadAdminAsset(request, env))) {
          return protectedAsset(notFoundResponse(request.method), true);
        }
        if (artwork) {
          const image = await serveArtwork(request.method, artwork[1], artwork[2] as keyof typeof IMAGE_CONTENT_TYPES, env.ARTWORK_MEDIA);
          return protectedAsset(image, direct);
        }
      }
      // /admin is deliberately not disallowed. Every admin page already sends noindex (meta tag and
      // X-Robots-Tag), but a robots.txt block stops Google from ever seeing that noindex, so an admin
      // URL that was crawled earlier stays indexed. Crawlable + noindex is what removes it.
      if (path === '/robots.txt') return new Response(request.method === 'HEAD' ? null : 'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + SITE_URL + '/sitemap.xml\n', { headers: { 'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'public, max-age=300' } });
      if (path === '/sitemap.xml' || path === '/llms.txt') {
        await initializeDatabase(env.DB);
        applySiteContent(await readSite(env.DB));
        const products = await readCatalog(env.DB);
        const [body, type] = path === '/llms.txt' ? [buildLlmsTxt(products), 'text/plain'] : [buildSitemap(products), 'application/xml'];
        return new Response(request.method === 'HEAD' ? null : body, { headers: { 'Content-Type':type + '; charset=utf-8', 'Cache-Control':'public, max-age=300' } });
      }
      const legacyHtml = htmlRedirectTarget(path);
      if (legacyHtml) return Response.redirect(new URL(legacyHtml + url.search, url.origin).href, 301);
      if (isAssetPath(path)) {
        if (!kind || (kind === 'crm' && !await canReadAdminAsset(request, env))) return notFoundResponse(request.method);
        const asset = await env.ASSETS.fetch(request);
        if (asset.ok && (asset.headers.get('content-type') ?? '').includes('text/html')) return notFoundResponse(request.method);
        if (kind === 'bundle') return asset;
        return protectedAsset(asset, kind === 'crm' || imageNavigation(request));
      }
      await initializeDatabase(env.DB);
      const [site, offers] = await Promise.all([readSite(env.DB), publicOffers(env.DB)]);
      applySiteContent(site);
      const products=(await readCatalog(env.DB)).filter(p => p.status === 'active');
      const seo=pageSeo(path,products);
      if (!seo.notFound && path !== seo.canonicalPath && !seo.noindex) return Response.redirect(new URL(seo.canonicalPath + url.search,url.origin).href,301);
      const asset=await env.ASSETS.fetch(new Request(new URL('/index.html',url),{method:'GET'}));
      if (!asset.ok) return asset;
      const headers = new Headers({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': admin ? 'private, no-store' : 'no-cache',
      });
      if (seo.noindex) headers.set('X-Robots-Tag', 'noindex, follow');
      let template = await asset.text();
      if (!admin) headers.set('Content-Security-Policy', "base-uri 'none'; object-src 'none'; frame-ancestors 'self'");
      if (admin) {
        // Only trust the inline startup scripts in our built template, before adding any dynamic data.
        const nonce = randomBytes(18).toString('base64');
        template = template.replaceAll('<script>', `<script nonce="${nonce}">`);
        headers.set('X-Frame-Options', 'DENY');
        headers.set('Referrer-Policy', 'same-origin');
        headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
        headers.set('Content-Security-Policy', `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`);
      }
      const rendered = renderSeoHtml(template, path, products, { site, offers });
      return new Response(request.method === 'HEAD' ? null : rendered.html, { status: rendered.status, headers });
    }
    const origin = request.headers.get('Origin');
    const site = request.headers.get('Sec-Fetch-Site');
    if ((origin && origin !== url.origin) || (adminApi && ((site && site !== 'same-origin')
      || (request.method !== 'GET' && origin !== url.origin)))) {
      throw new ApiError(403, 'Cross-origin requests are blocked.');
    }
    // Only a successful login can have created a session. Handle other admin
    // calls before general schema initialization to reject anonymous probes cheaply.
    if (adminApi && path !== '/api/admin/login') return await handleAdminApi(request, path, env);
    if (request.method === 'GET' && path === '/api/analytics/config') return json(await analyticsConfig(env));
    if (request.method === 'GET' && path === '/api/checkout/status') {
      return json(checkoutStatus(env));
    }
    if (request.method === 'POST' && ['/api/orders', '/api/orders/lookup', '/api/admin/login', '/api/payments/verify'].includes(path)) {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
      const limit = await env.API_RATE_LIMIT.limit({ key: `${path}:${ip}` });
      if (!limit.success) return json({ error: 'Too many requests. Try again in a minute.' }, 429, { 'Retry-After': '60' });
    }
    await initializeDatabase(env.DB);
    if (request.method === 'POST' && path === '/api/payments/razorpay/webhook') return await paymentWebhook(env, request);
    if (request.method === 'POST' && path === '/api/payments/verify') return await verifyPayment(env, request);
    if (request.method === 'POST' && path === '/api/checkout/quote') return await quote(env.DB, request);
    if (request.method === 'GET' && path === '/api/site') return json({ site: await readSite(env.DB), offers: await publicOffers(env.DB) });
    if (request.method === 'GET' && path === '/api/products') {
      return json({ products: publicCatalog(await readCatalog(env.DB)) });
    }
    if (request.method === 'POST' && path === '/api/orders/lookup') return await lookupOrder(env.DB, request);
    if (request.method === 'POST' && path === '/api/orders') {
      if (env.CHECKOUT_ENABLED !== 'true') throw new ApiError(503, 'Online ordering is temporarily unavailable.');
      const payload = await readBody<{ items: CartItem[]; shippingAddress?: Partial<ShippingAddress>; gateway?: string; couponCode?: unknown; source?: unknown }>(request);
      if (payload.gateway !== 'Prepaid') throw new ApiError(400, 'Please pay online to complete your order.');
      return await createPaymentCheckout(env, request, payload.items, normalizeAddress(payload.shippingAddress), payload.couponCode, payload.source);
    }
    if (adminApi) return await handleAdminApi(request, path, env);
    throw new ApiError(404, 'API route not found.');
  } catch (error) {
    if (error instanceof ApiError) return json({ ok: false, error: error.message, message: error.message }, error.status);
    console.error('BagaBay API request failed', { method: request.method, name: error instanceof Error ? error.name : 'UnknownError' });
    return json({ ok: false, error: 'BagaBay is temporarily unavailable. Please try again.', message: 'BagaBay is temporarily unavailable. Please try again.' }, 503);
  }
}
