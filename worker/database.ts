import { INITIAL_PRODUCTS } from '../src/catalog/products';
import type { AdminNotification, Order, Product } from '../src/types/commerce';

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
}

export async function readCatalog(db: Database): Promise<Product[]> {
  const { results } = await db.prepare('SELECT id, payload FROM catalog_overrides').all<{
    id: string;
    payload: string | null;
  }>();
  const products = new Map(INITIAL_PRODUCTS.map((product) => [product.id, product]));
  for (const row of results) {
    if (row.payload === null) {
      products.delete(row.id);
    } else {
      products.set(row.id, JSON.parse(row.payload) as Product);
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

export function readOrder(row: StoredOrder): Order {
  return { ...JSON.parse(row.payload) as Order, isTest: row.is_test === 1 };
}
