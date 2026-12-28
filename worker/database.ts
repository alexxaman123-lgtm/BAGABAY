import { upgradeCanvas } from '../src/catalog/canvasOptions';
import { INITIAL_PRODUCTS } from '../src/catalog/products';
import type { AdminNotification, Order, Product } from '../src/types/commerce';
import { applyPricing } from '../src/catalog/pricing';
import { moveDiscountIntoPrices, readPricing, seedCoupons, STORE_SCHEMA } from './store';

type SqlValue = string | number | null;

interface QueryResult<T> {
  results: T[];
  meta: { changes: number };
}

export interface Statement {
  bind(...values: SqlValue[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<QueryResult<T>>;
  run(): Promise<QueryResult<unknown>>;
}

export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown[]>;
}

export type DispatchState = 'ready' | 'sending' | 'review' | 'done';

export interface StoredOrder {
  payload: string;
  request_hash: string;
  is_test: number;
  dispatch_state: DispatchState;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    request_key TEXT NOT NULL UNIQUE,
    request_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    is_test INTEGER NOT NULL CHECK (is_test IN (0, 1)),
    dispatch_state TEXT NOT NULL DEFAULT 'ready' CHECK (dispatch_state IN ('ready', 'sending', 'review', 'done')),
    payload TEXT NOT NULL CHECK (json_valid(payload))
  )`,
  'CREATE INDEX IF NOT EXISTS orders_created_at ON orders (created_at DESC)',
  `CREATE TABLE IF NOT EXISTS catalog_overrides (
    id TEXT PRIMARY KEY,
    payload TEXT CHECK (payload IS NULL OR json_valid(payload))
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL CHECK (json_valid(payload))
  )`,
  'CREATE INDEX IF NOT EXISTS notifications_created_at ON notifications (created_at DESC)',
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS admin_sessions_expires_at ON admin_sessions (expires_at)',
  'CREATE TABLE IF NOT EXISTS bagabay_schema (version INTEGER PRIMARY KEY)',
  'INSERT OR IGNORE INTO bagabay_schema (version) VALUES (1)',
];

const PAYMENT_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS payment_checkouts ("
    + "id TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, request_hash TEXT NOT NULL, "
    + "mode TEXT NOT NULL CHECK (mode IN ('test', 'live')), key_id TEXT NOT NULL, "
    + "razorpay_order_id TEXT UNIQUE, payment_id TEXT UNIQUE, "
    + "state TEXT NOT NULL CHECK (state IN ('creating', 'pending', 'paid', 'review')), "
    + "order_payload TEXT NOT NULL CHECK (json_valid(order_payload)), created_at TEXT NOT NULL)",
  'INSERT OR IGNORE INTO bagabay_schema (version) VALUES (2)',
];

// Some catalog overrides were saved from the seed catalog before the current product copy
// existed. Their real edits are prices, stock and SKUs, so this one-time pass brings the
// description and subtitle up to the current seed copy and leaves every other field alone.
// The guard matches the opening words of the old copy, so an override carrying different
// words is never rewritten.
export const COPY_REFRESH: Record<string, { description: string; subtitle?: string }> = {
    'prod-mahadev-dhyana-canvas': { description: 'A serene, high-contrast studio portrait of Lord Shiva in', subtitle: 'Kailash Contemplation & Crescent Moon Edition' },
    'prod-seven-horses-sunset-canvas': { description: 'Seven luminous white horses galloping across golden wate' },
    'prod-shri-ganesha-floral-canvas': { description: 'Warm folk-inspired Shri Ganesha adorned with blossoms an' },
    'prod-shri-krishna-lotus-canvas': { description: 'An expressive devotional artwork depicting Shri Krishna ' },
    'prod-sacred-kashi-ghats-canvas': { description: 'A panoramic architectural homage to the sacred ghats of ' },
    'prod-marble-buddha-mandala-canvas': { description: 'Sculptural serene Buddha framed by an intricate mandala ' },
    'prod-surya-dev-madhubani-canvas': { description: 'Traditional Madhubani linework celebrating radiant Surya' },
    'prod-seven-horses-crimson-canvas': { description: 'Bold crimson sunrise energy paired with seven unstoppabl' },
    'prod-seven-horses-ocean-canvas': { description: 'Seven white horses charging over luminous ocean waves at' },
    'prod-gaja-lakshmi-canvas': { description: 'Regal Gaja Lakshmi composition flanked by ceremonial whi' },
    'prod-maa-saraswati-canvas': { description: 'Luminous portrait of Maa Saraswati playing the wooden ve' },
    'prod-sacred-lotus-river-canvas': { description: 'A meditative landscape where blooming sacred lotuses mee' },
    'prod-neem-karoli-baba-canvas': { description: 'Warm devotional portrait honoring Neem Karoli Baba (Maha' },
    'prod-pichwai-kamdhenu-canvas': { description: 'Classic Pichwai-inspired sacred Kamdhenu surrounded by l' },
    'prod-royal-folk-elephant-canvas': { description: 'Hand-illustrated folk art terracotta elephant draped in ' },
    'prod-madhubani-twin-peacocks-canvas': { description: 'Vibrant turquoise twin peacocks mirrored around a bloomi' },
    'prod-kundalini-ink-meditation-canvas': { description: 'Dramatic monochrome ink study depicting rising kundalini' },
    'prod-dual-reflections-cubist-canvas': { description: 'Bold modern cubist portrait exploring twin perspectives ' },
};

export async function refreshOverrideCopy(db: Database): Promise<number> {
  const seed = new Map(INITIAL_PRODUCTS.map((product) => [product.id, product]));
  const { results } = await db.prepare('SELECT id, payload FROM catalog_overrides').all<{ id: string; payload: string | null }>();
  const updates: Statement[] = [];
  for (const row of results) {
    const previous = COPY_REFRESH[row.id];
    const current = seed.get(row.id);
    if (!previous || !row.payload || !current) continue;
    const product = JSON.parse(row.payload) as Product;
    let changed = false;
    if (typeof product.description === 'string' && product.description.startsWith(previous.description) && product.description !== current.description) {
      product.description = current.description;
      changed = true;
    }
    if (previous.subtitle && product.subtitle === previous.subtitle && product.subtitle !== current.subtitle) {
      product.subtitle = current.subtitle;
      changed = true;
    }
    if (changed) {
      updates.push(db.prepare('INSERT INTO catalog_overrides (id, payload) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload').bind(row.id, JSON.stringify(product)));
    }
  }
  if (updates.length) await db.batch(updates);
  return updates.length;
}

// Wrangler provisions the database during the first deploy. Create the schema in an atomic batch.
export async function initializeDatabase(db: Database): Promise<void> {
  const schema = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'bagabay_schema'")
    .first<{ name: string }>();
  if (!schema) {
    await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
  }
  const payments = await db.prepare('SELECT version FROM bagabay_schema WHERE version = 2').first();
  if (!payments) {
    await db.batch(PAYMENT_SCHEMA.map((sql) => db.prepare(sql)));
  }
  await db.prepare("CREATE TABLE IF NOT EXISTS order_email_delivery (order_id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  const copy = await db.prepare('SELECT version FROM bagabay_schema WHERE version = 3').first();
  if (!copy) {
    await refreshOverrideCopy(db);
    await db.prepare('INSERT OR IGNORE INTO bagabay_schema (version) VALUES (3)').run();
  }
  const store = await db.prepare('SELECT version FROM bagabay_schema WHERE version = 4').first();
  if (!store) {
    await db.batch([...STORE_SCHEMA.map(sql => db.prepare(sql)), ...seedCoupons(db), db.prepare('INSERT OR IGNORE INTO bagabay_schema (version) VALUES (4)')]);
  }
  if (!await db.prepare('SELECT version FROM bagabay_schema WHERE version = 5').first()) {
    await db.batch([
      db.prepare('CREATE TABLE IF NOT EXISTS crm_integrations (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL CHECK(json_valid(payload)))'),
      db.prepare('INSERT OR IGNORE INTO bagabay_schema (version) VALUES (5)'),
    ]);
  }
  // Version 6 belongs to the customer records, which install themselves (see customers.ts).
  if (!await db.prepare('SELECT version FROM bagabay_schema WHERE version = 7').first()) await moveDiscountIntoPrices(db);
}

/** The catalogue as the store shows it: seed products, admin changes, and the live price list applied. */
export async function readCatalog(db: Database): Promise<Product[]> {
  const rules = await readPricing(db);
  return (await readRawCatalog(db)).map(product => applyPricing(product, rules));
}
/** The catalogue as stored, before the price list is applied. */
export async function readRawCatalog(db: Database): Promise<Product[]> {
  const { results } = await db.prepare('SELECT id, payload FROM catalog_overrides').all<{
    id: string;
    payload: string | null;
  }>();
  const products = new Map(INITIAL_PRODUCTS.map((product) => [product.id, product]));
  for (const row of results) {
    if (row.payload === null) {
      products.delete(row.id);
    } else {
      products.set(row.id, upgradeCanvas(JSON.parse(row.payload) as Product, products.get(row.id)));
    }
  }
  return [...products.values()];
}

export function writeCatalogOverride(db: Database, id: string, product: Product | null) {
  return db.prepare(`INSERT INTO catalog_overrides (id, payload) VALUES (?, ?)
    ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`)
    .bind(id, product ? JSON.stringify(product) : null).run();
}

export function notificationStatement(db: Database, notification: AdminNotification): Statement {
  return db.prepare('INSERT INTO notifications (id, created_at, payload) VALUES (?, ?, ?)')
    .bind(notification.id, notification.createdAt, JSON.stringify(notification));
}

export function readOrder(row: Pick<StoredOrder, 'payload' | 'is_test'>): Order {
  return { ...JSON.parse(row.payload) as Order, isTest: row.is_test === 1 };
}
