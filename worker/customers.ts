import { randomBytes } from 'node:crypto';
import { Buffer } from 'node:buffer';
import type { Database, StoredOrder } from './database';
import { readOrder } from './database';
import { ApiError, json, readBody } from './http';
import type { Actor } from './store';
import type { CustomerSummary, Order } from '../src/types/commerce';
import { verifyImageMagicBytes } from '../server/security';

// The customer record is a CRM contact, never a credential. Keep order-time
// shipping details in the original order. No email-only guest account linking.
const schema = [
  `CREATE TABLE IF NOT EXISTS crm_customers (
    id TEXT PRIMARY KEY, email TEXT NOT NULL, phone TEXT NOT NULL,
    name TEXT NOT NULL, city TEXT NOT NULL, province TEXT NOT NULL,
    latest_at TEXT NOT NULL, latest_order TEXT NOT NULL, UNIQUE(email, phone)
  )`,
  `CREATE TABLE IF NOT EXISTS crm_customer_orders (
    order_id TEXT PRIMARY KEY REFERENCES orders(id),
    customer_id TEXT NOT NULL REFERENCES crm_customers(id),
    UNIQUE(customer_id, order_id)
  )`,
  `CREATE TABLE IF NOT EXISTS crm_customer_notes (
    id TEXT PRIMARY KEY, customer_id TEXT NOT NULL, order_id TEXT NOT NULL,
    created_at TEXT NOT NULL, author TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL,
    FOREIGN KEY(customer_id,order_id) REFERENCES crm_customer_orders(customer_id,order_id)
  )`,
  'CREATE INDEX IF NOT EXISTS customer_notes_by_date ON crm_customer_notes(customer_id,created_at DESC)',
  `CREATE TABLE IF NOT EXISTS crm_customer_files (
    id TEXT PRIMARY KEY, customer_id TEXT NOT NULL, order_id TEXT NOT NULL,
    created_at TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, ssec TEXT NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('pending','ready','removing')),
    FOREIGN KEY(customer_id,order_id) REFERENCES crm_customer_orders(customer_id,order_id)
  )`,
  'CREATE INDEX IF NOT EXISTS customer_files_by_date ON crm_customer_files(customer_id,created_at DESC)',
  'INSERT OR IGNORE INTO bagabay_schema (version) VALUES (6)',
];

// Install only on authenticated CRM access / scheduled work. A failed backfill
// must not prevent a payment from being recorded or a public page from loading.
async function ensureCustomers(db: Database) {
  if (!await db.prepare('SELECT version FROM bagabay_schema WHERE version=6').first()) {
    await db.batch(schema.map(sql => db.prepare(sql)));
  }
}

function contact(order: Order) {
  if (order.isTest || order.paymentProvider !== 'razorpay' || order.paymentStatus !== 'paid') return;
  const a = order.shippingAddress;
  const email = a?.email?.trim().toLowerCase();
  const phone = a?.phone?.trim();
  if (!email || !phone) return;
  return { email, phone, name: [a.firstName, a.lastName].filter(Boolean).join(' ').trim() || email,
    city: a.city ?? '', province: a.province ?? '' };
}

async function linkOrders(db: Database, orders: Order[]) {
  const statements = [];
  for (const order of orders) {
    const a = contact(order);
    if (!a) continue;
    statements.push(db.prepare(`INSERT INTO crm_customers(id,email,phone,name,city,province,latest_at,latest_order)
      VALUES (lower(hex(randomblob(16))),?,?,?,?,?,?,?)
      ON CONFLICT(email,phone) DO UPDATE SET name=excluded.name,city=excluded.city,province=excluded.province,
        latest_at=excluded.latest_at,latest_order=excluded.latest_order
      WHERE (excluded.latest_at,excluded.latest_order) > (crm_customers.latest_at,crm_customers.latest_order)`)
      .bind(a.email, a.phone, a.name, a.city, a.province, order.paidAt || order.createdAt, order.id));
    statements.push(db.prepare(`INSERT INTO crm_customer_orders(order_id,customer_id)
      SELECT ?,id FROM crm_customers WHERE email=? AND phone=? ON CONFLICT(order_id) DO NOTHING`)
      .bind(order.id, a.email, a.phone));
  }
  if (statements.length) await db.batch(statements);
}

const livePaid = `o.is_test=0 AND json_extract(o.payload,'$.paymentProvider')='razorpay'
  AND json_extract(o.payload,'$.paymentStatus')='paid'`;

// Catch up in small idempotent batches on the existing 10-minute job, even if
// nobody opens the CRM. The dashboard can also pick up new purchases immediately.
export async function syncCustomers(db: Database) {
  await ensureCustomers(db);
  const rows = await db.prepare(`SELECT o.* FROM orders o LEFT JOIN crm_customer_orders l ON l.order_id=o.id
    WHERE l.order_id IS NULL AND ${livePaid} AND length(trim(json_extract(o.payload,'$.shippingAddress.email')))>0
    AND length(trim(json_extract(o.payload,'$.shippingAddress.phone')))>0 ORDER BY o.created_at LIMIT 15`).all<StoredOrder>();
  await linkOrders(db, rows.results.map(readOrder));
}

type Linked = { id: string; email: string; name: string; phone: string; city: string; province: string; orderId: string };
export async function customerList(db: Database, orders: Order[]) {
  await ensureCustomers(db);
  const read = async () => (await db.prepare(`SELECT c.id,c.name,c.email,c.phone,c.city,c.province,l.order_id AS orderId
    FROM crm_customers c JOIN crm_customer_orders l ON l.customer_id=c.id`).all<Linked>()).results;
  let linked = await read();
  const known = new Set(linked.map(row => row.orderId));
  const eligible = orders.filter(order => contact(order));
  const missing = eligible.filter(order => !known.has(order.id));
  if (missing.length) {
    await linkOrders(db, missing.slice(0, 15));
    linked = await read();
  }
  const byOrder = new Map(linked.map(row => [row.orderId, row]));
  const summaries = new Map<string, CustomerSummary>();
  for (const order of eligible) {
    const row = byOrder.get(order.id);
    if (!row) continue;
    const { orderId, ...profile } = row;
    const current: CustomerSummary = summaries.get(row.id) ?? {
      ...profile, orderIds: [], totalSpentInr: 0, ordersCount: 0, lastOrderAt: '',
    };
    current.orderIds!.push(orderId);
    current.ordersCount++;
    current.totalSpentInr += order.totalInr;
    const when = order.paidAt || order.createdAt;
    if (when > current.lastOrderAt) current.lastOrderAt = when;
    summaries.set(row.id, current);
  }
  return { customers: [...summaries.values()], customerSyncPending: missing.length > 15 };
}

export interface PhotoStore {
  put(key: string, bytes: Uint8Array, options: { ssecKey: string; httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string, options: { ssecKey: string }): Promise<{ body?: ReadableStream } | null>;
  delete(key: string): Promise<void>;
}
interface ProfileEnv {
  DB: Database;
  ARTWORK_MEDIA?: PhotoStore;
  API_RATE_LIMIT: { limit(options: {key: string}): Promise<{success: boolean}> };
}
const filePath = (id: string) => 'private/customer-evidence/' + id;
const maxSize = 4 * 1024 * 1024;
const missing = () => new ApiError(404, 'Customer or order not found.');

export async function profileApi(request: Request, path: string, env: ProfileEnv, actor: Actor) {
  const match = /^\/api\/admin\/customers\/([0-9a-f]{32})(?:\/(notes|files)(?:\/([0-9a-f]{32}))?)?$/.exec(path);
  if (!match) throw missing();
  const [, id, action, fileId] = match;
  const db = env.DB, bucket = env.ARTWORK_MEDIA, owner = actor.role === 'owner';
  if (action === 'files' && !owner) throw new ApiError(403, 'Only the owner can manage customer photos.');
  await ensureCustomers(db);
  const isLinked = async (orderId?: string) => db.prepare(`SELECT 1 FROM crm_customer_orders l
    JOIN orders o ON o.id=l.order_id WHERE l.customer_id=? AND ${livePaid} AND (? IS NULL OR o.id=?) LIMIT 1`)
    .bind(id, orderId ?? null, orderId ?? null).first();
  if (!await isLinked()) throw missing();
  if (request.method === 'GET' && !action) {
    const notes = await db.prepare(`SELECT n.id,n.order_id AS orderId,n.created_at AS at,n.author,n.kind,n.body
      FROM crm_customer_notes n JOIN orders o ON n.order_id=o.id WHERE n.customer_id=? AND ${livePaid}
      ORDER BY n.created_at DESC LIMIT 100`).bind(id).all();
    const files = owner ? (await db.prepare(`SELECT f.id,f.order_id AS orderId,f.created_at AS at,f.size
      FROM crm_customer_files f JOIN orders o ON f.order_id=o.id WHERE f.customer_id=? AND f.state='ready' AND ${livePaid}
      ORDER BY f.created_at DESC LIMIT 100`).bind(id).all()).results : [];
    return json({ notes: notes.results, files, canUpload: owner && !!bucket });
  }
  if (request.method === 'POST' && action && !fileId) {
    const limit = await env.API_RATE_LIMIT.limit({ key: 'profile-' + action + ':' + (request.headers.get('CF-Connecting-IP') ?? 'local') });
    if (!limit.success) throw new ApiError(429, 'Please wait a minute before trying again.');
    const data = await readBody<Record<string, unknown>>(request, action === 'files' ? Math.ceil(maxSize / 3) * 4 + 512 : 10000);
    if (typeof data.orderId !== 'string' || !data.orderId || !await isLinked(data.orderId)) throw missing();
    const entry = randomBytes(16).toString('hex'), at = new Date().toISOString();
    if (action === 'notes') {
      const note = typeof data.body === 'string' ? data.body.trim() : '';
      if (!note || note.length > 1000 || typeof data.kind !== 'string' || !['Support','Damage','Return','Preference','Resolved'].includes(data.kind)) {
        throw new ApiError(400, 'Select a category and write 1–1,000 characters.');
      }
      await db.prepare('INSERT INTO crm_customer_notes (id,customer_id,order_id,created_at,author,kind,body) VALUES(?,?,?,?,?,?,?)')
        .bind(entry, id, data.orderId, at, actor.role, data.kind, note).run();
      return json({ id: entry }, 201);
    }
    if (!bucket) throw new ApiError(503, 'Photo storage unavailable.');
    const parts = typeof data.dataUrl === 'string' && /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data.dataUrl);
    if (!parts) throw new ApiError(400, 'Choose a JPG, PNG or WebP photo.');
    const bytes = Buffer.from(parts[2], 'base64');
    if (bytes.length > maxSize) throw new ApiError(413, 'Use a photo up to 4 MB.');
    if (!verifyImageMagicBytes(bytes, parts[1])) throw new ApiError(400, 'Invalid photo.');
    // D1 retains the per-file SSE-C key. No public media URL, filename or customer identifier in R2.
    const key = randomBytes(32).toString('hex');
    await db.prepare("INSERT INTO crm_customer_files(id,customer_id,order_id,created_at,mime,size,ssec,state) VALUES (?,?,?,?,?,?,?,'pending')")
      .bind(entry,id,data.orderId,at,parts[1],bytes.length,key).run();
    await bucket.put(filePath(entry), bytes, { ssecKey: key, httpMetadata: { contentType: 'application/octet-stream' } });
    await db.prepare("UPDATE crm_customer_files SET state='ready' WHERE id=? AND state='pending'").bind(entry).run();
    return json({ id: entry }, 201);
  }
  if (action === 'files' && fileId && bucket) {
    const photo = await db.prepare("SELECT order_id,mime,ssec FROM crm_customer_files WHERE customer_id=? AND id=? AND state='ready'")
      .bind(id,fileId).first<{order_id: string; mime: string; ssec: string}>();
    if (!photo || !await isLinked(photo.order_id)) throw missing();
    if (request.method === 'GET') {
      const object = await bucket.get(filePath(fileId), { ssecKey: photo.ssec });
      if (!object?.body) throw new ApiError(404, 'Photo unavailable.');
      const data = Buffer.from(await new Response(object.body).arrayBuffer());
      return json({ dataUrl: 'data:' + photo.mime + ';base64,' + data.toString('base64') });
    }
    if (request.method === 'DELETE') {
      await db.prepare("UPDATE crm_customer_files SET state='removing' WHERE customer_id=? AND id=?").bind(id,fileId).run();
      await bucket.delete(filePath(fileId));
      await db.prepare('DELETE FROM crm_customer_files WHERE customer_id=? AND id=?').bind(id,fileId).run();
      return json({ ok: true });
    }
  }
  throw missing();
}

// Recover interrupted R2 writes or removals only. Never expire ready evidence here.
export async function clearInterruptedFiles(db: Database, bucket: PhotoStore) {
  const stale = await db.prepare("SELECT id FROM crm_customer_files WHERE state IN ('pending','removing') AND created_at < ? LIMIT 5")
    .bind(new Date(Date.now() - 3600000).toISOString()).all<{id:string}>();
  for (const file of stale.results) {
    const claim = await db.prepare("UPDATE crm_customer_files SET state='removing' WHERE id=? AND state IN ('pending','removing')").bind(file.id).run();
    if (claim.meta.changes !== 1) continue;
    await bucket.delete(filePath(file.id));
    await db.prepare("DELETE FROM crm_customer_files WHERE id=? AND state='removing'").bind(file.id).run();
  }
}
