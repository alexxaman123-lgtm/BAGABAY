import { DEFAULT_COUPONS, normaliseCode, type Coupon } from '../src/catalog/coupons';
import { normalisePricing, type PricingRules } from '../src/catalog/pricing';
import { normaliseSite, PRICE_MESSAGE, type SiteSettings } from '../src/data/site';
import type { Database, Statement } from './database';

/** Editable business data: price list, site content, coupons, and the history and backups that protect them. */
export const STORE_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload)), updated_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK (json_valid(payload)), created_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS coupon_redemptions (order_id TEXT PRIMARY KEY, code TEXT NOT NULL, created_at TEXT NOT NULL)",
  'CREATE INDEX IF NOT EXISTS coupon_redemptions_code ON coupon_redemptions (code)',
  "CREATE TABLE IF NOT EXISTS change_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, summary TEXT NOT NULL, before TEXT, after TEXT)",
  'CREATE INDEX IF NOT EXISTS change_log_at ON change_log (at DESC)',
  "CREATE TABLE IF NOT EXISTS backups (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, note TEXT NOT NULL, payload TEXT NOT NULL CHECK (json_valid(payload)))",
  "ALTER TABLE admin_sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'owner'",
];
export const seedCoupons = (db: Database) => DEFAULT_COUPONS.map(c => { const { used: _used, ...rest } = c; return db.prepare('INSERT OR IGNORE INTO coupons (code, payload, created_at) VALUES (?, ?, ?)').bind(c.code, JSON.stringify(rest), new Date().toISOString()); });

export type SettingKey = 'pricing' | 'site';
async function readSetting(db: Database, key: SettingKey): Promise<unknown> {
  try {
    const row = await db.prepare('SELECT payload FROM settings WHERE key = ?').bind(key).first<{ payload: string }>();
    return row ? JSON.parse(row.payload) : undefined;
  } catch { return undefined; } // before the table exists
}
export const readPricing = async (db: Database): Promise<PricingRules> => normalisePricing(await readSetting(db, 'pricing'));
export const readSite = async (db: Database): Promise<SiteSettings> => normaliseSite(await readSetting(db, 'site'));

export interface Actor { role: 'owner' | 'staff'; name: string }
const logStatement = (db: Database, actor: Actor, kind: string, ref: string, summary: string, before: unknown, after: unknown) =>
  db.prepare('INSERT INTO change_log (at, actor, kind, ref, summary, before, after) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(new Date().toISOString(), actor.name, kind, ref, summary.slice(0, 200), before === undefined ? null : JSON.stringify(before), after === undefined ? null : JSON.stringify(after));

/** Saves a setting and records what it was before, in one step. */
export async function writeSetting(db: Database, key: SettingKey, value: unknown, actor: Actor, summary: string) {
  const before = await readSetting(db, key);
  await db.batch([
    db.prepare('INSERT INTO settings (key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at').bind(key, JSON.stringify(value), new Date().toISOString()),
    logStatement(db, actor, key, key, summary, before ?? null, value),
  ]);
}

export async function readCoupons(db: Database): Promise<Coupon[]> {
  try {
    const { results } = await db.prepare('SELECT c.code, c.payload, (SELECT COUNT(*) FROM coupon_redemptions r WHERE r.code = c.code) AS used FROM coupons c ORDER BY c.created_at, c.code').all<{ code: string; payload: string; used: number }>();
    return results.map(row => ({ ...JSON.parse(row.payload) as Coupon, code: row.code, used: Number(row.used) }));
  } catch { return []; }
}
/** Listed, active, current offers, without anything the store should not see. */
export async function publicOffers(db: Database) {
  const now = new Date();
  return (await readCoupons(db)).filter(c => c.listed && c.active && (!c.startsAt || new Date(c.startsAt) <= now) && (!c.expiresAt || new Date(c.expiresAt) >= now) && (c.usageLimit === null || c.used < c.usageLimit))
    .map(({ code, title, kind, value, frames, sizes, productIds, minSpendInr, allItemsAboveInr }) => ({ code, title, kind, value, frames, sizes, productIds, minSpendInr, allItemsAboveInr }));
}
export async function findCoupon(db: Database, code: unknown): Promise<Coupon | null> {
  const clean = normaliseCode(code);
  return clean ? (await readCoupons(db)).find(c => c.code === clean) ?? null : null;
}
export async function saveCoupon(db: Database, coupon: Coupon, actor: Actor, previousCode?: string) {
  const all = await readCoupons(db), before = all.find(c => c.code === (previousCode ?? coupon.code));
  const { used: _used, ...payload } = coupon;
  const statements: Statement[] = [];
  if (previousCode && previousCode !== coupon.code) statements.push(db.prepare('DELETE FROM coupons WHERE code = ?').bind(previousCode));
  statements.push(db.prepare('INSERT INTO coupons (code, payload, created_at) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET payload = excluded.payload').bind(coupon.code, JSON.stringify(payload), new Date().toISOString()));
  statements.push(logStatement(db, actor, 'coupon', coupon.code, (before ? 'Changed coupon ' : 'Added coupon ') + coupon.code, before ?? null, payload));
  await db.batch(statements);
}
export async function deleteCoupon(db: Database, code: string, actor: Actor) {
  const before = (await readCoupons(db)).find(c => c.code === code);
  if (!before) return false;
  await db.batch([db.prepare('DELETE FROM coupons WHERE code = ?').bind(code), logStatement(db, actor, 'coupon', code, 'Deleted coupon ' + code, before, null)]);
  return true;
}
/** Records a coupon against a paid order once, however many times the payment is confirmed. */
export const redemptionStatement = (db: Database, orderId: string, paymentId: string) =>
  db.prepare("INSERT OR IGNORE INTO coupon_redemptions (order_id, code, created_at) SELECT id, json_extract(payload, '$.couponCode'), ? FROM orders WHERE id = ? AND json_extract(payload, '$.razorpayPaymentId') = ? AND json_extract(payload, '$.couponCode') IS NOT NULL")
    .bind(new Date().toISOString(), orderId, paymentId);

export const productLog = (db: Database, actor: Actor, id: string, summary: string, before: unknown, after: unknown) => logStatement(db, actor, 'product', id, summary, before ?? null, after ?? null);

/**
 * One-time step, schema version 7. The discount is part of every price now (MRP crossed out, price beside it), so the
 * seeded New Year codes, which the checkout applied by itself, would come off a second time. They are switched off, and
 * an offer bar saved in admin stops naming them. A backup is taken first, every change is in the history, and the owner
 * can turn a code on again. The version row goes in last, so a second request running this at the same time changes nothing.
 */
export async function moveDiscountIntoPrices(db: Database) {
  const seeded = DEFAULT_COUPONS.map(c => c.code), first = 'NOT EXISTS (SELECT 1 FROM bagabay_schema WHERE version = 7)';
  const names = (message: string) => seeded.some(code => message.toUpperCase().includes(code));
  const at = new Date().toISOString(), statements: Statement[] = [];
  const log = (kind: string, ref: string, summary: string, before: unknown, after: unknown) => statements.push(
    db.prepare('INSERT INTO change_log (at, actor, kind, ref, summary, before, after) SELECT ?, ?, ?, ?, ?, ?, ? WHERE ' + first).bind(at, 'Shop update', kind, ref, summary, JSON.stringify(before), JSON.stringify(after)));
  for (const coupon of (await readCoupons(db)).filter(c => c.active && seeded.includes(c.code))) {
    const { used: _used, ...payload } = { ...coupon, active: false };
    log('coupon', coupon.code, 'Turned off coupon ' + coupon.code + ': the discount is part of the prices now', coupon, payload);
    statements.push(db.prepare('UPDATE coupons SET payload = ? WHERE code = ? AND ' + first).bind(JSON.stringify(payload), coupon.code));
  }
  const saved = await readSetting(db, 'site') as { announcement?: { messages?: unknown } } | undefined, messages = saved?.announcement?.messages;
  if (Array.isArray(messages) && messages.some(m => typeof m === 'string' && names(m))) {
    const place = messages.findIndex(m => typeof m === 'string' && names(m));
    const next = { ...saved, announcement: { ...saved!.announcement, messages: messages.map((m, i) => i === place ? PRICE_MESSAGE : m).filter(m => typeof m !== 'string' || !names(m)) } };
    log('site', 'site', 'Offer bar: the New Year codes are no longer named', saved, next);
    statements.push(db.prepare("UPDATE settings SET payload = ?, updated_at = ? WHERE key = 'site' AND " + first).bind(JSON.stringify(next), at));
  }
  // The history above can undo every change by itself, so a failed backup must not keep the shop from opening.
  if (statements.length) await createBackup(db, 'Before the discount moved into the prices').catch(() => console.error('Backup before schema version 7 failed'));
  await db.batch([...statements, db.prepare('INSERT OR IGNORE INTO bagabay_schema (version) VALUES (7)')]);
}

export interface ChangeEntry { id: number; at: string; actor: string; kind: string; ref: string; summary: string; before: unknown; after: unknown }
export async function readHistory(db: Database, limit = 200): Promise<ChangeEntry[]> {
  const { results } = await db.prepare('SELECT * FROM change_log ORDER BY id DESC LIMIT ?').bind(limit).all<{ id: number; at: string; actor: string; kind: string; ref: string; summary: string; before: string | null; after: string | null }>();
  return results.map(row => ({ ...row, before: row.before ? JSON.parse(row.before) : null, after: row.after ? JSON.parse(row.after) : null }));
}

/** Everything editable, in one piece. Orders are never part of a backup: restoring must not touch what customers paid. */
export async function snapshot(db: Database) {
  const [catalog, settings, coupons] = await Promise.all([
    db.prepare('SELECT id, payload FROM catalog_overrides').all<{ id: string; payload: string | null }>(),
    db.prepare('SELECT key, payload FROM settings').all<{ key: string; payload: string }>(),
    db.prepare('SELECT code, payload, created_at FROM coupons').all<{ code: string; payload: string; created_at: string }>(),
  ]);
  return { version: 1, catalog: catalog.results, settings: settings.results, coupons: coupons.results };
}
export type Snapshot = Awaited<ReturnType<typeof snapshot>>;
export async function createBackup(db: Database, note: string): Promise<string> {
  const id = new Date().toISOString().replace(/[:.]/g, '-') + '-' + Math.random().toString(36).slice(2, 6);
  await db.prepare('INSERT INTO backups (id, created_at, note, payload) VALUES (?, ?, ?, ?)').bind(id, new Date().toISOString(), note.slice(0, 120), JSON.stringify(await snapshot(db))).run();
  // Keep the latest 40.
  await db.prepare('DELETE FROM backups WHERE id NOT IN (SELECT id FROM backups ORDER BY created_at DESC LIMIT 40)').run();
  return id;
}
export async function listBackups(db: Database) {
  const { results } = await db.prepare('SELECT id, created_at, note, length(payload) AS bytes FROM backups ORDER BY created_at DESC').all<{ id: string; created_at: string; note: string; bytes: number }>();
  return results;
}
export async function readBackup(db: Database, id: string): Promise<Snapshot | null> {
  const row = await db.prepare('SELECT payload FROM backups WHERE id = ?').bind(id).first<{ payload: string }>();
  return row ? JSON.parse(row.payload) as Snapshot : null;
}
function validSnapshot(value: unknown): value is Snapshot {
  const v = value as Snapshot;
  return Boolean(v && v.version === 1 && Array.isArray(v.catalog) && Array.isArray(v.settings) && Array.isArray(v.coupons)
    && v.catalog.every(r => typeof r.id === 'string' && (r.payload === null || typeof r.payload === 'string'))
    && v.settings.every(r => (r.key === 'pricing' || r.key === 'site') && typeof r.payload === 'string')
    && v.coupons.every(r => typeof r.code === 'string' && typeof r.payload === 'string'));
}
/** Puts the catalogue, settings and coupons back as they were. Takes a backup of the current state first. */
export async function restoreSnapshot(db: Database, data: unknown, actor: Actor, label: string) {
  if (!validSnapshot(data)) throw new Error('This is not a Baga Bay backup.');
  for (const r of [...data.catalog.map(x => x.payload), ...data.settings.map(x => x.payload), ...data.coupons.map(x => x.payload)]) if (r !== null) JSON.parse(r);
  await createBackup(db, 'Before restoring ' + label);
  const now = new Date().toISOString();
  await db.batch([
    db.prepare('DELETE FROM catalog_overrides'), db.prepare('DELETE FROM settings'), db.prepare('DELETE FROM coupons'),
    ...data.catalog.map(r => db.prepare('INSERT INTO catalog_overrides (id, payload) VALUES (?, ?)').bind(r.id, r.payload)),
    ...data.settings.map(r => db.prepare('INSERT INTO settings (key, payload, updated_at) VALUES (?, ?, ?)').bind(r.key, r.payload, now)),
    ...data.coupons.map(r => db.prepare('INSERT INTO coupons (code, payload, created_at) VALUES (?, ?, ?)').bind(r.code, r.payload, r.created_at ?? now)),
    logStatement(db, actor, 'restore', label, 'Restored ' + label, null, null),
  ]);
}
/** A daily backup, taken by the scheduled job. */
export async function dailyBackup(db: Database) {
  const last = await db.prepare('SELECT created_at FROM backups ORDER BY created_at DESC LIMIT 1').first<{ created_at: string }>();
  if (!last || Date.now() - Date.parse(last.created_at) > 24 * 3600 * 1000) await createBackup(db, 'Daily backup');
}
