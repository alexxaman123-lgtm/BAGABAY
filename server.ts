import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  CartItem,
  Order,
  OrderStatus,
  PrintSizeKey,
  Product,
  ShippingAddress,
  ZodiacCategory,
} from './src/types/commerce';
import {
  aggregateCustomersFromOrders,
  buildQikinkOrderPayload,
  calculateOrderTotals,
  generateQikinkOrderNumber,
  PRINT_SIZE_SPECS,
  validateSafeImageUrl,
  validateShippingAddress,
} from './src/utils/commerceRules';
import {
  sanitizeEmail,
  sanitizeMultilineText,
  sanitizePhone,
  sanitizePinCode,
  sanitizeSku,
  sanitizeText,
} from './src/utils/sanitize';
import {
  hashPassword,
  isAdminBootstrapRequired,
  isEnvAdminConfigured,
  issueAdminToken,
  loadStore,
  revokeAdminToken,
  saveStore,
  verifyAdminPassword,
  verifyAdminToken,
} from './server/store';
import {
  dispatchOrderToQikink,
  getQikinkStatusSummary,
  testQikinkConnection,
} from './server/qikink';
import {
  createCorsMiddleware,
  createRateLimiter,
  createSecurityHeadersMiddleware,
  parseAllowedOrigins,
  validateStrongPassword,
  verifyImageMagicBytes,
  verifyOrderOwnership,
} from './server/security';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB

const VALID_CATEGORIES: ZodiacCategory[] = [
  'Astrological Artworks',
  'Religious Artworks',
  'God Artworks',
];

const VALID_ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'synced_to_qikink',
  'in_production',
  'shipped',
  'delivered',
  'cancelled',
];

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

function extractBearerToken(req: Request): string {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Unauthorized. Please sign in to the BagaBay Admin CRM.' });
    return;
  }
  next();
}

function noStoreCache(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function parseProductBody(
  body: Record<string, unknown>,
  existing?: Product
): Product | { error: string } {
  const title = sanitizeText(body.title, 80);
  const subtitle = sanitizeText(body.subtitle, 120);
  const zodiacSign = sanitizeText(body.zodiacSign, 40);
  const description = sanitizeMultilineText(body.description, 800);
  const paperSpec =
    sanitizeText(body.paperSpec, 120) ||
    '380 GSM Gallery-Wrapped Stretched Canvas · Solid Pinewood Frame · Ready to Hang';
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  const category = VALID_CATEGORIES.includes(body.category as ZodiacCategory)
    ? (body.category as ZodiacCategory)
    : 'Astrological Artworks';
  const status = body.status === 'draft' ? 'draft' : 'active';
  const isInHouseExclusive = body.isInHouseExclusive !== false;
  const isFeatured = Boolean(body.isFeatured ?? true);
  const isBestSeller = Boolean(body.isBestSeller);
  const isHotSelling = Boolean(body.isHotSelling);

  if (title.length < 2 || title.length > 80) {
    return { error: 'Artwork title must be between 2 and 80 characters.' };
  }
  if (zodiacSign.length < 2 || zodiacSign.length > 40) {
    return { error: 'Please specify a theme or deity/sign label (2–40 chars).' };
  }
  if (!validateSafeImageUrl(imageUrl)) {
    return { error: 'Image must be an uploaded design, a studio slot, or a valid public https:// URL.' };
  }

  const rawVariants = (body.variants || {}) as Record<
    string,
    { priceInr?: unknown; qikinkSku?: unknown; inStock?: unknown }
  >;
  const sizes: PrintSizeKey[] = ['8x12', '16x20', '20x30'];
  const variants = {} as Product['variants'];

  for (const size of sizes) {
    const incoming = rawVariants[size] || {};
    const priceNum = Number(incoming.priceInr);
    if (!Number.isFinite(priceNum) || priceNum < 99 || priceNum > 99999) {
      return { error: `Price for ${PRINT_SIZE_SPECS[size].label} must be between ₹99 and ₹99,999.` };
    }
    const cleanedSku = sanitizeSku(incoming.qikinkSku);
    const sku =
      cleanedSku || `BB-${slugify(title).slice(0, 5).toUpperCase() || 'ART'}-${size.toUpperCase()}`;

    variants[size] = {
      size,
      label: PRINT_SIZE_SPECS[size].label,
      dimensionsCm: PRINT_SIZE_SPECS[size].dimensionsCm,
      priceInr: Math.round(priceNum),
      qikinkSku: sku,
      inStock: incoming.inStock !== false,
    };
  }

  return {
    id: existing ? existing.id : `prod-${crypto.randomBytes(4).toString('hex')}`,
    slug: existing ? existing.slug : slugify(title) || `art-${Date.now()}`,
    title,
    subtitle: subtitle || `${zodiacSign} Exclusive Wall Print`,
    zodiacSign,
    category,
    description:
      description ||
      'Exclusive in-house artwork designed by the BagaBay studio and printed on gallery-wrapped stretched canvas.',
    paperSpec,
    imageUrl,
    isInHouseExclusive,
    isFeatured,
    isBestSeller,
    isHotSelling,
    status,
    variants,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
  };
}

async function startServer(): Promise<void> {
  const app = express();

  // Disable server fingerprinting and trust immediate reverse proxy for accurate req.ip
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Global security headers on all responses
  app.use(createSecurityHeadersMiddleware(IS_PROD));

  // Strict CORS & baseline rate limiting on API routes
  const allowedOrigins = parseAllowedOrigins();
  const apiGeneralLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    keyPrefix: 'api-general',
  });
  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
    keyPrefix: 'admin-auth',
    message: 'Too many sign-in attempts. Please wait 15 minutes before trying again.',
  });
  const orderLookupLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
    keyPrefix: 'order-lookup',
    message: 'Too many order lookup requests. Please try again shortly.',
  });
  const orderCreateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
    keyPrefix: 'order-create',
    message: 'Too many checkout requests from this network. Please wait a few minutes.',
  });
  const uploadLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 20,
    keyPrefix: 'admin-upload',
  });

  app.use('/api', createCorsMiddleware(allowedOrigins));
  app.use('/api', apiGeneralLimiter);
  app.use('/api/admin', noStoreCache);
  app.use('/api/orders', noStoreCache);

  // Tight default JSON body limit for all routes (uploads get a dedicated authenticated parser)
  const defaultJsonParser = express.json({ limit: '100kb' });
  const uploadJsonParser = express.json({ limit: '9mb' });

  app.use((req, res, next) => {
    if (req.path === '/api/admin/upload' && req.method === 'POST') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Serve uploaded artwork designs & mockups safely (no dotfiles, strict nosniff)
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {
    // Read-only container fallback
  }
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      dotfiles: 'deny',
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', 'inline');
      },
    })
  );

  // --- Public Storefront API ---
  app.get('/api/products', (_req, res) => {
    const db = loadStore();
    const activeProducts = db.products.filter((p) => p.status === 'active');
    res.json({ products: activeProducts });
  });

  // Verified customer order tracking: requires both orderNumber AND matching email or phone
  app.post('/api/orders/lookup', orderLookupLimiter, (req, res) => {
    const orderNum = sanitizeText(req.body?.orderNumber, 20).toUpperCase();
    const contact = sanitizeText(req.body?.contact, 120);

    if (!orderNum || !contact) {
      res.status(400).json({
        error: 'Please enter both your order number and the email or mobile number used at checkout.',
      });
      return;
    }

    const db = loadStore();
    const found = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNum);
    if (
      !found ||
      !verifyOrderOwnership(found.shippingAddress.email, found.shippingAddress.phone, contact)
    ) {
      res.status(404).json({
        error: 'No matching order found. Check your order number and checkout email or mobile number.',
      });
      return;
    }

    res.json({
      orderNumber: found.orderNumber,
      status: found.status,
      createdAt: found.createdAt,
      totalInr: found.totalInr,
      gateway: found.gateway,
      items: found.items.map((i) => ({ title: i.title, size: i.size, quantity: i.quantity })),
    });
  });

  app.post('/api/orders', orderCreateLimiter, async (req, res) => {
    try {
      const body = (req.body || {}) as {
        items?: CartItem[];
        shippingAddress?: Partial<ShippingAddress>;
        gateway?: unknown;
      };

      if (!Array.isArray(body.items) || body.items.length === 0) {
        res.status(400).json({ error: 'Your bag is empty.' });
        return;
      }

      const addrError = validateShippingAddress(body.shippingAddress || {});
      if (addrError) {
        res.status(400).json({ error: addrError });
        return;
      }

      const gateway = body.gateway === 'COD' ? 'COD' : 'Prepaid';
      const db = loadStore();
      const pricing = calculateOrderTotals(body.items, db.products);

      const seq = db.orderSequence;
      db.orderSequence += 1;
      const orderNumber = generateQikinkOrderNumber(seq);
      const nowIso = new Date().toISOString();

      const addr = body.shippingAddress as ShippingAddress;
      const sanitizedAddress: ShippingAddress = {
        firstName: sanitizeText(addr.firstName, 60),
        lastName: sanitizeText(addr.lastName, 60),
        email: sanitizeEmail(addr.email),
        phone: sanitizePhone(addr.phone),
        address1: sanitizeText(addr.address1, 160),
        address2: sanitizeText(addr.address2 || '', 120),
        city: sanitizeText(addr.city, 80),
        province: sanitizeText(addr.province, 80),
        zip: sanitizePinCode(addr.zip),
        countryCode: 'IN',
      };

      const order: Order = {
        id: `ord-${crypto.randomBytes(5).toString('hex')}`,
        orderNumber,
        createdAt: nowIso,
        gateway,
        status: 'pending',
        items: pricing.items,
        subtotalInr: pricing.subtotalInr,
        discountInr: pricing.discountInr,
        shippingInr: pricing.shippingInr,
        totalInr: pricing.totalInr,
        shippingAddress: sanitizedAddress,
        qikinkSyncState: 'not_synced',
      };

      if (db.autoSyncQikink) {
        const syncResult = await dispatchOrderToQikink(order, db.qikinkEnv, false);
        order.qikinkSyncState = syncResult.syncState;
        order.qikinkOrderId = syncResult.qikinkOrderId;
        order.qikinkLastResponse = syncResult.message;
        if (syncResult.ok) {
          order.status = 'synced_to_qikink';
          order.qikinkSyncedAt = new Date().toISOString();
        }
      }

      db.orders.unshift(order);
      const itemSummary = order.items
        .map((i) => `${i.quantity}× ${i.title} (${i.size}")`)
        .join(', ');

      db.notifications.unshift({
        id: `notif-${crypto.randomBytes(4).toString('hex')}`,
        type: 'new_order',
        title: `New Order #${order.orderNumber}`,
        message: `${order.shippingAddress.firstName} ${order.shippingAddress.lastName} ordered ${itemSummary} — ₹${order.totalInr.toLocaleString('en-IN')} (${order.gateway}).`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        createdAt: nowIso,
        read: false,
      });

      saveStore(db);

      // Return customer-safe order receipt without internal fulfillment diagnostics
      res.status(201).json({
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          createdAt: order.createdAt,
          gateway: order.gateway,
          status: order.status,
          items: order.items,
          subtotalInr: order.subtotalInr,
          discountInr: order.discountInr,
          shippingInr: order.shippingInr,
          totalInr: order.totalInr,
          shippingAddress: order.shippingAddress,
          qikinkSyncState: order.qikinkSyncState,
        },
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not create order.',
      });
    }
  });

  // --- Admin Auth API ---
  app.get('/api/admin/auth-status', (req, res) => {
    const token = extractBearerToken(req);
    const authenticated = verifyAdminToken(token);
    res.json({
      authenticated,
      needsBootstrap: isAdminBootstrapRequired(),
      envManaged: isEnvAdminConfigured(),
      adminDomain: 'admin@bagabay.in',
    });
  });

  app.post('/api/admin/bootstrap', authLimiter, (req, res) => {
    if (!isAdminBootstrapRequired()) {
      res.status(403).json({ error: 'Admin password has already been configured. Please sign in.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const strengthErr = validateStrongPassword(password);
    if (strengthErr) {
      res.status(400).json({ error: strengthErr });
      return;
    }

    const db = loadStore();
    db.adminCredentialHash = hashPassword(password);
    saveStore(db);

    const session = issueAdminToken();
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      adminDomain: 'admin@bagabay.in',
    });
  });

  app.post('/api/admin/login', authLimiter, (req, res) => {
    if (isAdminBootstrapRequired()) {
      res.status(409).json({ error: 'Admin account not claimed yet. Set your password first.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128 || !verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const session = issueAdminToken();
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      adminDomain: 'admin@bagabay.in',
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) revokeAdminToken(token);
    res.json({ ok: true });
  });

  // --- Protected Admin Artwork Upload Route (Auth + Rate Limit before 9MB parser) ---
  app.post('/api/admin/upload', requireAdminAuth, uploadLimiter, uploadJsonParser, (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Please upload a valid PNG, JPG, or WEBP artwork image.' });
      return;
    }

    const mime = match[1];
    const ext = ALLOWED_IMAGE_MIMES[mime];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Image file must be under 6 MB.' });
      return;
    }

    if (!verifyImageMagicBytes(buffer, mime)) {
      res.status(400).json({ error: 'Uploaded file signature does not match a valid PNG, JPG, or WEBP image.' });
      return;
    }

    const filename = `design-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    try {
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      fs.writeFileSync(targetPath, buffer, { mode: 0o644 });
    } catch {
      res.status(500).json({ error: 'Could not save uploaded file on this server.' });
      return;
    }
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // --- Protected Admin CRM Routes ---
  app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
    const db = loadStore();
    const totalRevenueInr = db.orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalInr, 0);
    const pendingFulfillmentCount = db.orders.filter(
      (o) => o.status === 'pending' && o.qikinkSyncState === 'not_synced'
    ).length;
    const syncedCount = db.orders.filter(
      (o) =>
        o.qikinkSyncState === 'synced_live' ||
        o.qikinkSyncState === 'synced_sandbox' ||
        o.qikinkSyncState === 'simulated'
    ).length;
    const unreadNotifications = db.notifications.filter((n) => !n.read).length;

    res.json({
      metrics: {
        totalRevenueInr,
        totalOrders: db.orders.length,
        pendingFulfillmentCount,
        syncedCount,
        activeProductsCount: db.products.filter((p) => p.status === 'active').length,
        inHousePercent:
          db.products.length > 0
            ? Math.round(
                (db.products.filter((p) => p.isInHouseExclusive).length / db.products.length) * 100
              )
            : 90,
        unreadNotifications,
      },
      products: db.products,
      orders: db.orders,
      notifications: db.notifications.slice(0, 30),
      customers: aggregateCustomersFromOrders(db.orders),
      qikink: getQikinkStatusSummary(db.autoSyncQikink, db.qikinkEnv),
    });
  });

  app.post('/api/admin/products', requireAdminAuth, (req, res) => {
    const parsed = parseProductBody((req.body || {}) as Record<string, unknown>);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const db = loadStore();
    db.products.unshift(parsed);
    saveStore(db);
    res.status(201).json({ product: parsed });
  });

  app.put('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    const productId = sanitizeText(req.params.id, 80);
    const db = loadStore();
    const index = db.products.findIndex((p) => p.id === productId);
    if (index === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const parsed = parseProductBody((req.body || {}) as Record<string, unknown>, db.products[index]);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    db.products[index] = parsed;
    saveStore(db);
    res.json({ product: parsed });
  });

  app.delete('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    const productId = sanitizeText(req.params.id, 80);
    const db = loadStore();
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== productId);
    if (db.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    saveStore(db);
    res.json({ ok: true });
  });

  app.patch('/api/admin/orders/:id/status', requireAdminAuth, (req, res) => {
    const orderId = sanitizeText(req.params.id, 80);
    const status = req.body?.status as OrderStatus;
    if (!VALID_ORDER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const db = loadStore();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = status;
    saveStore(db);
    res.json({ order });
  });

  app.get('/api/admin/orders/:id/qikink-payload', requireAdminAuth, (req, res) => {
    const orderId = sanitizeText(req.params.id, 80);
    const db = loadStore();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({
      env: db.qikinkEnv,
      payload: buildQikinkOrderPayload(order, db.qikinkEnv),
    });
  });

  app.post('/api/admin/orders/:id/qikink-sync', requireAdminAuth, async (req, res) => {
    const orderId = sanitizeText(req.params.id, 80);
    const db = loadStore();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const allowSimulation = Boolean(req.body?.simulate);
    const result = await dispatchOrderToQikink(order, db.qikinkEnv, allowSimulation);

    order.qikinkSyncState = result.syncState;
    order.qikinkLastResponse = result.message;
    if (result.qikinkOrderId) {
      order.qikinkOrderId = result.qikinkOrderId;
    }
    if (result.ok) {
      order.status = 'synced_to_qikink';
      order.qikinkSyncedAt = new Date().toISOString();
    }

    db.notifications.unshift({
      id: `notif-${crypto.randomBytes(4).toString('hex')}`,
      type: result.ok ? 'qikink_sync' : 'qikink_error',
      title: result.ok
        ? `Fulfillment Dispatched #${order.orderNumber}`
        : `Fulfillment Attention #${order.orderNumber}`,
      message: result.message,
      orderId: order.id,
      orderNumber: order.orderNumber,
      createdAt: new Date().toISOString(),
      read: false,
    });

    saveStore(db);
    res.json({
      ok: result.ok,
      order,
      message: result.message,
      payload: result.payload,
    });
  });

  app.post('/api/admin/qikink/settings', requireAdminAuth, (req, res) => {
    const db = loadStore();
    let changed = false;
    if (typeof req.body?.autoSyncEnabled === 'boolean') {
      db.autoSyncQikink = req.body.autoSyncEnabled;
      changed = true;
    }
    if (req.body?.env === 'sandbox' || req.body?.env === 'live') {
      db.qikinkEnv = req.body.env;
      changed = true;
    }
    if (changed) {
      saveStore(db);
    }
    res.json({ qikink: getQikinkStatusSummary(db.autoSyncQikink, db.qikinkEnv) });
  });

  app.post('/api/admin/qikink/test', requireAdminAuth, async (_req, res) => {
    const db = loadStore();
    const result = await testQikinkConnection(db.qikinkEnv);
    res.json(result);
  });

  app.post('/api/admin/notifications/read', requireAdminAuth, (req, res) => {
    const db = loadStore();
    const id = typeof req.body?.id === 'string' ? sanitizeText(req.body.id, 80) : null;
    for (const notif of db.notifications) {
      if (!id || notif.id === id) {
        notif.read = true;
      }
    }
    saveStore(db);
    res.json({ ok: true });
  });

  // Explicit JSON 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // --- Frontend Mounting ---
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny', index: false }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found.');
      }
    });
  }

  // Centralized error handler (never leaks stack traces or internal debug details)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (typeof err === 'object' && err !== null && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload exceeds size limit.' });
      return;
    }
    if (!IS_PROD) {
      console.error('Unhandled server error:', err);
    }
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BagaBay server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BagaBay server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
