import { upgradeCanvas } from '../src/catalog/canvasOptions';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminNotification,
  Order,
  Product,
} from '../src/types/commerce';
import { createInitialProducts } from '../src/catalog/products';

export interface StoreDatabase {
  orderSequence: number;
  adminCredentialHash: string | null; // format: salt:scryptHex
  autoSyncQikink: boolean;
  qikinkEnv: 'live';
  products: Product[];
  orders: Order[];
  notifications: AdminNotification[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'bagabay-store.json');

const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET, 'utf8').digest()
  : crypto.randomBytes(32);

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const MAX_PASSWORD_LENGTH = 128;

// Stores revoked token signature -> expiration epoch ms (pruned automatically)
const revokedTokens = new Map<string, number>();



function createSeedOrders(): Order[] {
  return [
    {
      id: 'ord-seed-1001',
      orderNumber: 'BB2612020001',
      createdAt: '2026-12-02T14:22:00.000Z',
      gateway: 'Prepaid',
      status: 'shipped',
      items: [
        {
          productId: 'prod-seven-horses-sunset-canvas',
          title: 'Seven White Horses Golden Sunset Canvas',
          size: '20x30',
          sku: 'BB-HVS-20X30',
          unitPriceInr: 3299,
          quantity: 1,
          lineTotalInr: 3299,
          imageUrl: '/assets/designs/seven-white-horses-golden-sunset-canvas.webp',
        },
      ],
      subtotalInr: 3299,
      discountInr: 495,
      shippingInr: 0,
      totalInr: 2804,
      shippingAddress: {
        firstName: 'Ananya',
        lastName: 'Deshmukh',
        email: 'ananya.deshmukh@example.in',
        phone: '9820411290',
        address1: '702 Sea Breeze Apartments, Carter Road',
        address2: 'Bandra West',
        city: 'Mumbai',
        province: 'Maharashtra',
        zip: '400050',
        countryCode: 'IN',
      },
      qikinkSyncState: 'synced_sandbox',
      qikinkOrderId: 'FP-SBX-88412',
      qikinkSyncedAt: '2026-12-02T14:25:10.000Z',
      qikinkLastResponse: 'Accepted by canvas studio fulfillment queue (20×30 Stretched Canvas)',
    },
    {
      id: 'ord-seed-1002',
      orderNumber: 'BB2612030002',
      createdAt: '2026-12-03T09:48:00.000Z',
      gateway: 'Prepaid',
      status: 'pending',
      items: [
        {
          productId: 'prod-shri-ganesha-floral-canvas',
          title: 'Shri Siddhivinayak Floral Canvas',
          size: '16x20',
          sku: 'BB-GAN-16X20',
          unitPriceInr: 1999,
          quantity: 1,
          lineTotalInr: 1999,
          imageUrl: '/assets/designs/shri-siddhivinayak-floral-canvas.webp',
        },
        {
          productId: 'prod-sacred-kashi-ghats-canvas',
          title: 'Sacred Kashi Ghats Sunrise Canvas',
          size: '20x30',
          sku: 'BB-KSH-20X30',
          unitPriceInr: 3299,
          quantity: 1,
          lineTotalInr: 3299,
          imageUrl: '/assets/designs/sacred-kashi-ghats-sunrise-canvas.webp',
        },
      ],
      subtotalInr: 5298,
      discountInr: 795,
      shippingInr: 0,
      totalInr: 4503,
      shippingAddress: {
        firstName: 'Rohan',
        lastName: 'Malhotra',
        email: 'rohan.malhotra@example.in',
        phone: '9811349087',
        address1: '18 Defence Colony, Block C',
        address2: 'Second Floor',
        city: 'New Delhi',
        province: 'Delhi',
        zip: '110024',
        countryCode: 'IN',
      },
      qikinkSyncState: 'not_synced',
    },
    {
      id: 'ord-seed-1003',
      orderNumber: 'BB2612040003',
      createdAt: '2026-12-04T07:15:00.000Z',
      gateway: 'COD',
      status: 'pending',
      items: [
        {
          productId: 'prod-mahadev-dhyana-canvas',
          title: 'Mahadev Dhyana Stretched Canvas',
          size: '16x20',
          sku: 'BB-SHV-16X20',
          unitPriceInr: 1999,
          quantity: 1,
          lineTotalInr: 1999,
          imageUrl: '/assets/designs/mahadev-dhyana-stretched-canvas.webp',
        },
      ],
      subtotalInr: 1999,
      discountInr: 0,
      shippingInr: 0,
      totalInr: 1999,
      shippingAddress: {
        firstName: 'Meera',
        lastName: 'Krishnan',
        email: 'meera.krishnan@example.in',
        phone: '9900187234',
        address1: '412 12th Main Road, HAL 2nd Stage',
        address2: 'Indiranagar',
        city: 'Bengaluru',
        province: 'Karnataka',
        zip: '560038',
        countryCode: 'IN',
      },
      qikinkSyncState: 'not_synced',
    },
  ];
}

function createSeedNotifications(): AdminNotification[] {
  return [
    {
      id: 'notif-seed-1',
      type: 'new_order',
      title: 'New Order #BB2612040003',
      message:
        'Meera Krishnan ordered 1× Mahadev Dhyana Stretched Canvas (16×20 in) — ₹1,999 COD. Ready for fulfillment dispatch.',
      orderId: 'ord-seed-1003',
      orderNumber: 'BB2612040003',
      createdAt: '2026-12-04T07:15:00.000Z',
      read: false,
    },
    {
      id: 'notif-seed-2',
      type: 'new_order',
      title: 'New Bundle Order #BB2612030002',
      message:
        'Rohan Malhotra ordered Shri Siddhivinayak Floral Canvas (16×20) + Sacred Kashi Ghats Sunrise Canvas (20×30) — ₹4,503 Prepaid.',
      orderId: 'ord-seed-1002',
      orderNumber: 'BB2612030002',
      createdAt: '2026-12-03T09:48:00.000Z',
      read: false,
    },
  ];
}

let cachedDb: StoreDatabase | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  try {
    fs.chmodSync(DATA_DIR, 0o700);
  } catch {
    // Ignore on filesystems that disallow chmod
  }
}

export function loadStore(): StoreDatabase {
  if (cachedDb) return cachedDb;
  try {
    ensureDataDir();
  } catch {
    // Read-only filesystem: proceed to check or seed in memory
  }
  if (fs.existsSync(DATA_FILE)) {
    try {
      fs.chmodSync(DATA_FILE, 0o600);
    } catch {
      // Ignore on read-only or restricted filesystems
    }
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoreDatabase;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders)) {
        parsed.qikinkEnv = 'live';
        // Auto-migrate legacy placeholder catalog to the 18 primary stretched canvases
        const validCats = new Set(['Astrological Artworks', 'Religious Artworks', 'God Artworks', 'Nature Artworks', 'Modern Artworks', 'Love Artworks']);
        const hasLegacyCatalog =
          parsed.products.some((p) => !validCats.has(p.category)) ||
          parsed.products.some(
            (p) => p.id === 'prod-navagraha-mandala' || p.imageUrl.startsWith('slot:')
          ) ||
          !parsed.products.some(
            (p) =>
              p.imageUrl.startsWith('/assets/designs/') ||
              p.imageUrl.startsWith('/assets/aistudio/')
          );

        if (hasLegacyCatalog) {
          parsed.products = createInitialProducts();
          const hasLegacySeedOrders = parsed.orders.some((o) =>
            o.items.some((i) => i.imageUrl.startsWith('slot:'))
          );
          if (hasLegacySeedOrders) {
            parsed.orders = createSeedOrders();
            parsed.notifications = createSeedNotifications();
          }
          saveStore(parsed);
        } else {
          const signPrefixRe =
            /^(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\s*·\s*/i;
          const seedById = new Map(createInitialProducts().map((item) => [item.id, item]));
          let migrated = false;
          parsed.products = parsed.products.map((p) => {
            const cleaned = p.zodiacSign.replace(signPrefixRe, '');
            if (cleaned !== p.zodiacSign) migrated = true;
            const seed = seedById.get(p.id);
            const upgraded = upgradeCanvas(p, seed);
            if (upgraded !== p) { p = upgraded; migrated = true; }
            let nextImageUrl = p.imageUrl;
            let nextStudioAngle = p.studioAngleUrl;
            let nextStudioCloseup = p.studioCloseupUrl;
            let nextRoomMockup = p.roomMockupUrl;
            let nextRoomMockup2 = p.roomMockup2Url;
            let nextPaperSpec = p.paperSpec;
            if (seed) {
              if (p.imageUrl.startsWith('/assets/aistudio/')) {
                nextImageUrl = seed.imageUrl;
                migrated = true;
              }
              if (seed.studioAngleUrl && nextStudioAngle !== seed.studioAngleUrl) {
                nextStudioAngle = seed.studioAngleUrl;
                migrated = true;
              }
              if (seed.studioCloseupUrl && nextStudioCloseup !== seed.studioCloseupUrl) {
                nextStudioCloseup = seed.studioCloseupUrl;
                migrated = true;
              }
              if (
                seed.roomMockupUrl &&
                (!nextRoomMockup || nextRoomMockup.endsWith('-room.webp'))
              ) {
                nextRoomMockup = seed.roomMockupUrl;
                migrated = true;
              }
              if (seed.roomMockup2Url && nextRoomMockup2 !== seed.roomMockup2Url) {
                nextRoomMockup2 = seed.roomMockup2Url;
                migrated = true;
              }
              if (nextPaperSpec !== seed.paperSpec && nextPaperSpec.includes('1.5"')) {
                nextPaperSpec = seed.paperSpec;
                migrated = true;
              }
            }
            const rest = { ...p } as Product & { wallMockupUrl?: string };
            if ('wallMockupUrl' in rest) {
              delete rest.wallMockupUrl;
              migrated = true;
            }
            return {
              ...rest,
              zodiacSign: cleaned,
              imageUrl: nextImageUrl,
              studioAngleUrl: nextStudioAngle,
              studioCloseupUrl: nextStudioCloseup,
              roomMockupUrl: nextRoomMockup,
              roomMockup2Url: nextRoomMockup2,
              paperSpec: nextPaperSpec,
              isBestSeller: Boolean(p.isBestSeller),
              isHotSelling: Boolean(p.isHotSelling),
            };
          });
          if (migrated) {
            saveStore(parsed);
          }
        }
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }

  cachedDb = {
    orderSequence: 4,
    adminCredentialHash: null,
    autoSyncQikink: false,
    qikinkEnv: 'live',
    products: createInitialProducts(),
    orders: createSeedOrders(),
    notifications: createSeedNotifications(),
  };
  saveStore(cachedDb);
  return cachedDb;
}

export function saveStore(db: StoreDatabase): void {
  cachedDb = db;
  try {
    ensureDataDir();
    const tmpFile = `${DATA_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, DATA_FILE);
    try {
      fs.chmodSync(DATA_FILE, 0o600);
    } catch {
      // Ignore on filesystems that disallow chmod
    }
  } catch {
    // Read-only deployment container: retain live state in memory safely
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEYLEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    })
    .toString('hex');
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return false;
  }

  // Versioned strong scrypt format: scrypt$N$r$p$salt$derivedHex
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 6) return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || !salt || !expectedHex) {
      return false;
    }
    try {
      const expected = Buffer.from(expectedHex, 'hex');
      if (expected.length === 0) return false;
      const derived = crypto.scryptSync(password, salt, expected.length, {
        N,
        r,
        p,
        maxmem: SCRYPT_MAXMEM,
      });
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  // Backward-compatible legacy format: salt:derivedHex
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    if (expected.length === 0) return false;
    const derived = crypto.scryptSync(password, salt, expected.length);
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getConfiguredEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

export function isEnvAdminConfigured(): boolean {
  return getConfiguredEnvAdminPassword().length > 0;
}

export function isAdminBootstrapRequired(): boolean {
  if (isEnvAdminConfigured()) return false;
  const db = loadStore();
  return !db.adminCredentialHash;
}

export function verifyAdminPassword(password: string): boolean {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return false;
  }
  // Configured ADMIN_PASSWORD environment secret always takes precedence over claimed fallback hash
  const envPassword = getConfiguredEnvAdminPassword();
  if (envPassword) {
    const candidateDigest = crypto.createHash('sha256').update(password, 'utf8').digest();
    const expectedDigest = crypto.createHash('sha256').update(envPassword, 'utf8').digest();
    return crypto.timingSafeEqual(candidateDigest, expectedDigest);
  }

  const db = loadStore();
  if (!db.adminCredentialHash) return false;
  return verifyPasswordHash(password, db.adminCredentialHash);
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [tok, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(tok);
    }
  }
}

export function issueAdminToken(): { token: string; expiresAt: string } {
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(JSON.stringify({ sub: 'admin@bagabay.in', exp, nonce })).toString(
    'base64url'
  );
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyAdminToken(token: string): boolean {
  if (!token || token.length > 512) return false;
  if (revokedTokens.size > 100) pruneRevokedTokens();
  if (revokedTokens.has(token)) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    return (
      decoded.sub === 'admin@bagabay.in' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function revokeAdminToken(token: string): void {
  if (!token || token.length > 512) return;
  pruneRevokedTokens();
  let exp = Date.now() + SESSION_TTL_MS;
  const parts = token.split('.');
  if (parts.length === 2) {
    try {
      const decoded = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
        exp?: number;
      };
      if (typeof decoded.exp === 'number' && decoded.exp > Date.now()) {
        exp = decoded.exp;
      }
    } catch {
      // Fall back to default TTL
    }
  }
  revokedTokens.set(token, exp);
}
