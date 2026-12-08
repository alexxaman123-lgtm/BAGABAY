import { ApiError, json, readBody } from './http';
import { renderSeoHtml } from './seo';
import { buildSitemap, pageSeo, SITE_URL } from '../src/utils/seo';
import { checkoutStatus, createPaymentCheckout, paymentWebhook, verifyPayment, type PaymentEnv } from './payments';
import { Buffer } from 'node:buffer';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { AdminNotification, CartItem, Order, OrderStatus, QikinkOrderPayload, ShippingAddress } from '../src/types/commerce';
import { aggregateCustomersFromOrders, buildQikinkOrderPayload, calculateOrderTotals, validateSafeImageUrl, validateShippingAddress } from '../src/utils/commerceRules';
import { sanitizeEmail, sanitizePhone, sanitizePinCode, sanitizeText } from '../src/utils/sanitize';
import { INITIAL_PRODUCTS } from '../src/catalog/products';
import { parseProductBody } from '../server/product';
import { dispatchOrderToQikink, getQikinkStatusSummary, testQikinkConnection } from '../server/qikink';
import { verifyImageMagicBytes, verifyOrderOwnership } from '../server/security';
import { initializeDatabase, notificationStatement, readCatalog, readOrder, writeCatalogOverride, type Database, type StoredOrder } from './database';

interface StoredArtwork {
  body?: ReadableStream;
  httpEtag: string;
  size: number;
}

interface ArtworkBucket {
  put(key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string): Promise<StoredArtwork | null>;
  head(key: string): Promise<StoredArtwork | null>;
}

interface Env extends PaymentEnv {
  DB: Database;
  ARTWORK_MEDIA?: ArtworkBucket;
  ASSETS: { fetch(request: Request): Promise<Response> };
  API_RATE_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ADMIN_PASSWORD?: string;
  CHECKOUT_ENABLED?: string;
  QIKINK_CLIENT_ID?: string;
  QIKINK_CLIENT_SECRET?: string;
  QIKINK_LIVE_CLIENT_ID?: string;
  QIKINK_LIVE_CLIENT_SECRET?: string;
  QIKINK_SANDBOX_SKU?: string;
  QIKINK_SANDBOX_CATALOG_ITEM?: string;
}

const ADMIN_DOMAIN = 'admin@bagabay.in';
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_UPLOAD_JSON_BYTES = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 1024;
const IMAGE_CONTENT_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
} as const;
const ORDER_STATUSES: OrderStatus[] = ['pending', 'synced_to_qikink', 'in_production', 'shipped', 'delivered', 'cancelled'];
const TEST_ADDRESS: ShippingAddress = {
  firstName: 'BagaBay', lastName: 'Sandbox Test', email: 'order-test@example.com', phone: '9999999999',
  address1: '100 Sandbox Test Street', address2: '', city: 'Bengaluru', province: 'Karnataka', zip: '560001', countryCode: 'IN',
};

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

function sessionKey(request: Request, password: string): string | null {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/i)?.[1];
  return token && password ? digest(`${token}:${password}`).toString('hex') : null;
}

async function hasSession(db: Database, key: string | null): Promise<boolean> {
  return Boolean(key && await db.prepare('SELECT 1 FROM admin_sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(key, Date.now()).first());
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

async function saveNewOrder(
  db: Database, key: string, cart: CartItem[], address: ShippingAddress, testSku?: string
): Promise<Response> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) {
    throw new ApiError(400, 'A valid checkout request ID is required. Refresh the page and try again.');
  }
  const isTest = testSku !== undefined;
  const requestKey = `${isTest ? 'sandbox' : 'checkout'}:${key}`;
  const requestHash = digest(JSON.stringify([cart, address, testSku])).toString('hex');
  const findExisting = () => db.prepare('SELECT * FROM orders WHERE request_key = ?').bind(requestKey).first<StoredOrder>();
  const replay = (row: StoredOrder) => {
    if (row.request_hash !== requestHash) throw new ApiError(409, 'This checkout request was already used for different details.');
    return json({ order: readOrder(row) });
  };
  const existing = await findExisting();
  if (existing) return replay(existing);

  const products = isTest ? INITIAL_PRODUCTS : await readCatalog(db);
  let pricing: ReturnType<typeof calculateOrderTotals>;
  try {
    pricing = calculateOrderTotals(cart, products);
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : 'Check the products in your bag.');
  }
  const order: Order = {
    id: crypto.randomUUID(),
    orderNumber: `BB${randomBytes(6).toString('hex').toUpperCase()}`,
    createdAt: new Date().toISOString(), gateway: 'COD', status: 'pending', isTest,
    items: pricing.items.map((item) => testSku ? { ...item, sku: testSku } : item),
    subtotalInr: pricing.subtotalInr, discountInr: pricing.discountInr,
    shippingInr: pricing.shippingInr, totalInr: pricing.totalInr,
    shippingAddress: address, qikinkSyncState: 'not_synced',
  };
  const insert = db.prepare(`INSERT INTO orders (id, order_number, request_key, request_hash, created_at, is_test, payload)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(order.id, order.orderNumber, requestKey, requestHash, order.createdAt, Number(isTest), JSON.stringify(order));
  const notice = notification(order, 'new_order', `${isTest ? 'Sandbox test' : 'New order'} #${order.orderNumber}`,
    isTest ? 'Sandbox test order ready for Qikink.' : 'A new Cash on Delivery order is ready for review.');

  try {
    await db.batch([insert, notificationStatement(db, notice)]);
  } catch (error) {
    const concurrentOrder = await findExisting();
    if (concurrentOrder) return replay(concurrentOrder);
    throw error;
  }
  return json({ order }, 201);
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
    items: order.items.map(({ title, size, quantity }) => ({ title, size, quantity })),
  });
}

function getSandboxSku(env: Env): string | undefined {
  const sku = env.QIKINK_SANDBOX_SKU?.trim();
  return sku && /^[A-Za-z0-9_-]{1,128}$/.test(sku) ? sku : undefined;
}

interface SandboxCatalogItem {
  storeSku: string;
  catalogSku: string;
  printTypeId: number;
  designCode: string;
  width: number;
  height: number;
  placementSku: string;
  designUrl: string;
  mockupUrl: string;
}

function readSandboxCatalogItem(raw: string): SandboxCatalogItem {
  const error = () => new ApiError(503, 'Check the QIKINK_SANDBOX_CATALOG_ITEM settings in Cloudflare.');
  let mapped: SandboxCatalogItem;
  try {
    mapped = JSON.parse(raw) as SandboxCatalogItem;
  } catch {
    throw error();
  }
  const isSku = (value: unknown) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,50}$/.test(value);
  const isUrl = (value: unknown) => typeof value === 'string' && value.startsWith('https://')
    && value.length <= 512 && validateSafeImageUrl(value);
  const validPrintTypes = [1, 2, 3, 5, 6, 7, 12, 13, 14, 15, 17, 23];
  if (!mapped || !isSku(mapped.storeSku) || !isSku(mapped.catalogSku)
    || !validPrintTypes.includes(mapped.printTypeId)
    || typeof mapped.designCode !== 'string' || !/^[A-Za-z0-9_-]{1,20}$/.test(mapped.designCode)
    || !Number.isFinite(mapped.width) || mapped.width <= 0
    || !Number.isFinite(mapped.height) || mapped.height <= 0
    || typeof mapped.placementSku !== 'string' || !/^[A-Za-z0-9_-]+$/.test(mapped.placementSku)
    || !isUrl(mapped.designUrl) || !isUrl(mapped.mockupUrl)) {
    throw error();
  }
  return mapped;
}

function buildSandboxOrderPayload(order: Order, env: Env): QikinkOrderPayload {
  const payload = buildQikinkOrderPayload(order, 'sandbox');
  if (!order.isTest || !env.QIKINK_SANDBOX_CATALOG_ITEM) return payload;

  const mapped = readSandboxCatalogItem(env.QIKINK_SANDBOX_CATALOG_ITEM);
  return {
    ...payload,
    line_items: payload.line_items.map((item) => item.sku === mapped.storeSku ? {
      ...item,
      search_from_my_products: 0,
      sku: mapped.catalogSku,
      print_type_id: mapped.printTypeId,
      designs: [{
        design_code: mapped.designCode,
        width_inches: String(mapped.width),
        height_inches: String(mapped.height),
        placement_sku: mapped.placementSku,
        design_link: mapped.designUrl,
        mockup_link: mapped.mockupUrl,
      }],
    } : item),
  };
}

function qikinkSummary(env: Env) {
  return {
    ...getQikinkStatusSummary(false, 'sandbox', env),
    sandboxOnly: true,
    sandboxSkuConfigured: Boolean(getSandboxSku(env)),
    liveCredentialsConfigured: getQikinkStatusSummary(false, 'live', env).configured,
  };
}

async function dashboard(env: Env): Promise<Response> {
  const db = env.DB;
  const products = await readCatalog(db);
  const { results } = await db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<StoredOrder>();
  const orders = results.map(readOrder);
  const customerOrders = orders.filter((order) => !order.isTest);
  const notifications = await db.prepare('SELECT payload, is_read FROM notifications ORDER BY created_at DESC LIMIT 30')
    .all<{ payload: string; is_read: number }>();
  const unread = await db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE is_read = 0').first<{ count: number }>();
  return json({
    metrics: {
      totalRevenueInr: customerOrders.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + o.totalInr, 0),
      totalOrders: customerOrders.length,
      pendingFulfillmentCount: customerOrders.filter((o) => o.status === 'pending').length,
      syncedCount: orders.filter((o) => o.qikinkSyncState === 'synced_sandbox').length,
      activeProductsCount: products.filter((p) => p.status === 'active').length,
      inHousePercent: products.length ? Math.round(products.filter((p) => p.isInHouseExclusive).length / products.length * 100) : 0,
      unreadNotifications: unread?.count ?? 0,
    },
    products, orders, customers: aggregateCustomersFromOrders(customerOrders), qikink: qikinkSummary(env),
    notifications: notifications.results.map((row) => ({ ...JSON.parse(row.payload) as AdminNotification, read: Boolean(row.is_read) })),
  });
}

async function syncSandboxOrder(row: StoredOrder, order: Order, request: Request, env: Env): Promise<Response> {
  if (!order.isTest || order.paymentProvider === 'razorpay' || order.status === 'cancelled') {
    throw new ApiError(409, 'Only active sandbox test orders can be sent to Qikink Sandbox.');
  }
  const { simulate } = await readBody<{ simulate?: boolean }>(request);
  if (simulate) {
    return json({ ok: true, order, message: 'Sandbox payload preview created.', payload: buildSandboxOrderPayload(order, env) });
  }
  if (row.dispatch_state === 'done') {
    return json({ ok: true, order, message: `Already sent to Qikink Sandbox (${order.qikinkOrderId}).` });
  }
  const sku = getSandboxSku(env);
  if (!sku || order.items.some((item) => item.sku !== sku)) {
    throw new ApiError(409, 'Create a new test order with the currently configured Qikink Sandbox SKU.');
  }
  const payload = buildSandboxOrderPayload(order, env);
  const db = env.DB;
  const claimed = await db.prepare(`UPDATE orders SET dispatch_state = 'sending'
    WHERE id = ? AND dispatch_state = 'ready' AND json_extract(payload, '$.status') = 'pending'`)
    .bind(order.id).run();
  if (claimed.meta.changes !== 1) {
    throw new ApiError(409, 'Check the order number in Qikink before attempting another dispatch.');
  }

  const result = await dispatchOrderToQikink(order, 'sandbox', false, env, payload);
  const updated: Order = {
    ...order, qikinkSyncState: result.syncState, qikinkLastResponse: result.message,
    ...(result.ok ? {
      status: 'synced_to_qikink', qikinkOrderId: result.qikinkOrderId, qikinkSyncedAt: new Date().toISOString(),
    } : {}),
  };
  const update = db.prepare("UPDATE orders SET payload = ?, dispatch_state = ? WHERE id = ? AND dispatch_state = 'sending'")
    .bind(JSON.stringify(updated), result.ok ? 'done' : result.uncertain ? 'review' : 'ready', order.id);
  const notice = notification(order, result.ok ? 'qikink_sync' : 'qikink_error',
    `Qikink Sandbox #${order.orderNumber}`, result.message);
  await db.batch([update, notificationStatement(db, notice)]);
  return json({ ok: result.ok, order: updated, message: result.message, payload: result.payload }, result.ok ? 200 : 502);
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
  const password = env.ADMIN_PASSWORD?.trim() ?? '';
  const key = sessionKey(request, password);
  if (method === 'GET' && path === '/api/admin/auth-status') {
    return json({ authenticated: await hasSession(db, key), needsBootstrap: false, envManaged: true, adminDomain: ADMIN_DOMAIN });
  }
  if (method === 'POST' && path === '/api/admin/login') {
    if (password.length < 10) throw new ApiError(503, 'Set a private ADMIN_PASSWORD in Cloudflare before signing in.');
    const input = (await readBody<{ password?: unknown }>(request)).password;
    if (typeof input !== 'string' || input.length > 128 || !timingSafeEqual(digest(input), digest(password))) {
      throw new ApiError(401, 'Incorrect admin password.');
    }
    const token = randomBytes(32).toString('hex');
    const expires = Date.now() + SESSION_DURATION_MS;
    await db.batch([
      db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(Date.now()),
      db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)')
        .bind(digest(`${token}:${password}`).toString('hex'), expires),
    ]);
    return json({ token, expiresAt: new Date(expires).toISOString(), adminDomain: ADMIN_DOMAIN });
  }
  if (method === 'POST' && path === '/api/admin/logout') {
    if (key) await db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(key).run();
    return json({ ok: true });
  }
  if (!await hasSession(db, key)) throw new ApiError(401, 'Sign in to the BagaBay Admin CRM.');
  if (method === 'GET' && path === '/api/admin/dashboard') return dashboard(env);
  if (method === 'POST' && path === '/api/admin/upload') return uploadArtwork(request, env);
  if (method === 'POST' && path === '/api/admin/qikink/test') {
    const { environment } = await readBody<{ environment?: unknown }>(request);
    if (environment !== undefined && environment !== 'sandbox' && environment !== 'live') {
      throw new ApiError(400, 'Choose sandbox or live to test the connection.');
    }
    return json(await testQikinkConnection(environment === 'live' ? 'live' : 'sandbox', env));
  }
  if (method === 'POST' && path === '/api/admin/qikink/settings') {
    return json({ qikink: qikinkSummary(env), error: 'This deployment supports manual Sandbox dispatch.' }, 409);
  }
  if (method === 'POST' && path === '/api/admin/orders/sandbox') {
    const sku = getSandboxSku(env);
    if (!sku) throw new ApiError(503, 'Set QIKINK_SANDBOX_SKU to a product SKU accepted by Qikink Sandbox.');
    return saveNewOrder(db, request.headers.get('Idempotency-Key') ?? '',
      [{ productId: INITIAL_PRODUCTS[0].id, size: '8x12', quantity: 1 }], TEST_ADDRESS, sku);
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
    const id = productPath[1];
    if ((method === 'POST') === Boolean(id)) throw new ApiError(405, 'This product method is unavailable.');
    const existing = id ? (await readCatalog(db)).find((product) => product.id === id) : undefined;
    if (id && !existing) throw new ApiError(404, 'Product not found.');
    if (method === 'DELETE') {
      await writeCatalogOverride(db, id, null);
      return json({ ok: true });
    }
    const product = parseProductBody(await readBody<Record<string, unknown>>(request), existing);
    if ('error' in product) throw new ApiError(400, product.error);
    await writeCatalogOverride(db, product.id, product);
    return json({ product }, method === 'POST' ? 201 : 200);
  }

  const orderPath = path.match(/^\/api\/admin\/orders\/([a-z0-9-]+)\/(status|qikink-sync|qikink-payload)$/i);
  if (orderPath) {
    const [, id, action] = orderPath;
    const row = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<StoredOrder>();
    if (!row) throw new ApiError(404, 'Order not found.');
    const order = readOrder(row);
    if (method === 'GET' && action === 'qikink-payload') return json({ env: 'sandbox', payload: buildSandboxOrderPayload(order, env) });
    if (method === 'POST' && action === 'qikink-sync') return syncSandboxOrder(row, order, request, env);
    if (method === 'PATCH' && action === 'status') {
      const { status } = await readBody<{ status: OrderStatus }>(request);
      if (!ORDER_STATUSES.includes(status)) throw new ApiError(400, 'Invalid order status.');
      const changed = await db.prepare(`UPDATE orders SET payload = json_set(payload, '$.status', ?)
        WHERE id = ? AND dispatch_state != 'sending'`).bind(status, id).run();
      if (changed.meta.changes !== 1) throw new ApiError(409, 'Order dispatch is in progress.');
      return json({ order: { ...order, status } });
    }
  }
  throw new ApiError(404, 'API route not found.');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const artwork = /^\/uploads\/(artwork-[a-f0-9]{32}\.(png|jpg|webp))$/.exec(path);
    try {
      if (artwork) {
        return await serveArtwork(request.method, artwork[1], artwork[2] as keyof typeof IMAGE_CONTENT_TYPES, env.ARTWORK_MEDIA);
      }
      if (path !== '/api' && !path.startsWith('/api/')) {
        if (!['GET','HEAD'].includes(request.method)) return env.ASSETS.fetch(request);
        if (path === '/robots.txt') return new Response(request.method === 'HEAD' ? null : 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ' + SITE_URL + '/sitemap.xml\n', { headers: { 'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'public, max-age=300' } });
        if (path === '/sitemap.xml') {
          await initializeDatabase(env.DB);
          return new Response(request.method === 'HEAD' ? null : buildSitemap(await readCatalog(env.DB)), { headers: { 'Content-Type':'application/xml; charset=utf-8', 'Cache-Control':'public, max-age=300' } });
        }
        if (/\.[a-z0-9]+$/i.test(path) || path.startsWith('/assets/') || path.startsWith('/src/') || path.startsWith('/uploads/')) return env.ASSETS.fetch(request);
        await initializeDatabase(env.DB);
        const products=(await readCatalog(env.DB)).filter(p => p.status === 'active');
        const seo=pageSeo(path,products);
        if (!seo.notFound && path !== seo.canonicalPath && !seo.noindex) return Response.redirect(new URL(seo.canonicalPath + url.search,url.origin).href,301);
        const asset=await env.ASSETS.fetch(new Request(new URL('/index.html',url),{method:'GET'}));
        if (!asset.ok) return asset;
        const rendered=renderSeoHtml(await asset.text(),path,products);
        return new Response(request.method === 'HEAD' ? null : rendered.html,{status:rendered.status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',...(seo.noindex ? {'X-Robots-Tag':'noindex, follow'} : {})}});
      }
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) throw new ApiError(403, 'Cross-origin requests are blocked.');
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
      if (request.method === 'GET' && path === '/api/products') {
        return json({ products: (await readCatalog(env.DB)).filter((p) => p.status === 'active') });
      }
      if (request.method === 'POST' && path === '/api/orders/lookup') return await lookupOrder(env.DB, request);
      if (request.method === 'POST' && path === '/api/orders') {
        if (env.CHECKOUT_ENABLED !== 'true') throw new ApiError(503, 'Online ordering is temporarily unavailable.');
        const payload = await readBody<{ items: CartItem[]; shippingAddress?: Partial<ShippingAddress>; gateway?: string }>(request);
        if (payload.gateway !== 'Prepaid') throw new ApiError(400, 'Please pay online to complete your order.');
        return await createPaymentCheckout(env, request, payload.items, normalizeAddress(payload.shippingAddress));
      }
      if (path.startsWith('/api/admin/')) return await handleAdminApi(request, path, env);
      throw new ApiError(404, 'API route not found.');
    } catch (error) {
      if (error instanceof ApiError) return json({ ok: false, error: error.message, message: error.message }, error.status);
      console.error('BagaBay API request failed', { method: request.method, name: error instanceof Error ? error.name : 'UnknownError' });
      return json({ ok: false, error: 'BagaBay is temporarily unavailable. Please try again.', message: 'BagaBay is temporarily unavailable. Please try again.' }, 503);
    }
  },
};
