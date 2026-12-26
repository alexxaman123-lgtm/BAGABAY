import { randomBytes } from 'node:crypto';
import { parseCoupon, normaliseCode } from '../src/catalog/coupons';
import { defaultSku, normalisePricing } from '../src/catalog/pricing';
import { normaliseSite } from '../src/data/site';
import type { Product } from '../src/types/commerce';
import { parseProductBody } from '../server/product';
import { readRawCatalog, type Database } from './database';
import { ApiError, json, readBody } from './http';
import {
  createBackup, deleteCoupon, listBackups, productLog, readBackup, readCoupons, readHistory, readPricing, readSite,
  restoreSnapshot, saveCoupon, writeSetting, type Actor,
} from './store';

const overrideOf = async (db: Database, id: string) => {
  const row = await db.prepare('SELECT payload FROM catalog_overrides WHERE id = ?').bind(id).first<{ payload: string | null }>();
  return row ? { existed: true, payload: row.payload === null ? null : JSON.parse(row.payload) as Product } : { existed: false, payload: null };
};
const putOverride = (db: Database, id: string, product: Product | null) =>
  db.prepare('INSERT INTO catalog_overrides (id, payload) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload').bind(id, product ? JSON.stringify(product) : null);

/** A product's own codes may not be used by any other product. Returns the first clash, in words. */
export function codeClash(product: Product, catalog: Product[]): string | null {
  const others = catalog.filter(p => p.id !== product.id);
  const taken = new Set(others.flatMap(p => Object.entries(p.variants).map(([key, o]) => o.sku || defaultSku(p.id, key))));
  for (const [key, v] of Object.entries(product.variants)) {
    const own = v.sku || defaultSku(product.id, key);
    if (taken.has(own)) return 'The product code ' + own + ' is already used by another artwork.';
    if (v.qikinkSku && others.some(p => Object.values(p.variants).some(o => o.qikinkSku === v.qikinkSku))) return 'The Qikink SKU ' + v.qikinkSku + ' is already used by another artwork.';
  }
  if (others.some(p => p.slug === product.slug)) return 'Another artwork already uses the address ' + product.slug + '.';
  return null;
}

/** Saves one product with its history entry. */
export async function saveProduct(db: Database, product: Product | null, id: string, actor: Actor, summary: string) {
  const before = await overrideOf(db, id);
  await db.batch([putOverride(db, id, product), productLog(db, actor, id, summary, before, product)]);
}

const owner = (actor: Actor) => { if (actor.role !== 'owner') throw new ApiError(403, 'Only the owner account can change this.'); };

/** Admin routes for the catalogue, prices, coupons, site content, history and backups. Null when the route is not one of these. */
export async function storeAdmin(request: Request, path: string, db: Database, actor: Actor): Promise<Response | null> {
  const method = request.method;
  if (method === 'GET' && path === '/api/admin/store') {
    const [pricing, site, coupons, history, backups] = await Promise.all([readPricing(db), readSite(db), readCoupons(db), readHistory(db, 150), listBackups(db)]);
    return json({ pricing, site, coupons, history: history.map(({ before: _b, after: _a, ...entry }) => ({ ...entry, undoable: ['product', 'coupon', 'pricing', 'site'].includes(entry.kind) })), backups, role: actor.role });
  }
  if (method === 'PUT' && path === '/api/admin/pricing') {
    owner(actor);
    const pricing = normalisePricing((await readBody<{ pricing?: unknown }>(request)).pricing);
    await writeSetting(db, 'pricing', pricing, actor, 'Changed the price list');
    return json({ pricing });
  }
  if (method === 'PATCH' && path === '/api/admin/seo') {
    owner(actor);
    const { route, title, description, reset } = await readBody<{route?:unknown;title?:unknown;description?:unknown;reset?:unknown}>(request,4096);
    if (typeof route !== 'string' || !/^\/[a-z0-9/-]{0,119}$/.test(route) || route.startsWith('/admin') || route.startsWith('/api'))
      throw new ApiError(400,'Choose a public store page.');
    const site = await readSite(db);
    if (reset === true) delete site.seo[route];
    else {
      if (typeof title !== 'string' || !title.trim() || title.length > 70 || typeof description !== 'string' || !description.trim() || description.length > 170)
        throw new ApiError(400,'Use a title up to 70 characters and a description up to 170.');
      site.seo[route] = { title:title.trim(), description:description.trim() };
    }
    await writeSetting(db,'site',site,actor,'Updated search listing for '+route);
    return json({site});
  }
  if (method === 'PUT' && path === '/api/admin/site') {
    owner(actor);
    const site = normaliseSite((await readBody<{ site?: unknown }>(request, 400 * 1024)).site);
    await writeSetting(db, 'site', site, actor, 'Changed the website content');
    return json({ site });
  }
  const couponPath = path.match(/^\/api\/admin\/coupons(?:\/([A-Za-z0-9_-]+))?$/);
  if (couponPath && ['POST', 'PUT', 'DELETE'].includes(method)) {
    owner(actor);
    const code = couponPath[1] ? normaliseCode(couponPath[1]) : undefined;
    if ((method === 'POST') === Boolean(code)) throw new ApiError(405, 'This coupon method is unavailable.');
    const all = await readCoupons(db), current = code ? all.find(c => c.code === code) : undefined;
    if (code && !current) throw new ApiError(404, 'Coupon not found.');
    if (method === 'DELETE') { await deleteCoupon(db, code!, actor); return json({ ok: true }); }
    const parsed = parseCoupon((await readBody<{ coupon?: Record<string, unknown> }>(request)).coupon ?? {}, current?.used ?? 0);
    if ('error' in parsed) throw new ApiError(400, parsed.error);
    if (parsed.code !== code && all.some(c => c.code === parsed.code)) throw new ApiError(409, 'A coupon called ' + parsed.code + ' already exists.');
    await saveCoupon(db, parsed, actor, code);
    return json({ coupon: parsed }, method === 'POST' ? 201 : 200);
  }

  const duplicate = path.match(/^\/api\/admin\/products\/([a-z0-9-]+)\/duplicate$/i);
  if (method === 'POST' && duplicate) {
    owner(actor);
    const catalog = await readRawCatalog(db), source = catalog.find(p => p.id === duplicate[1]);
    if (!source) throw new ApiError(404, 'Product not found.');
    let n = 2; while (catalog.some(p => p.slug === source.slug + '-' + n)) n++;
    const id = 'prod-' + randomBytes(4).toString('hex');
    const copy: Product = {
      ...structuredClone(source), id, slug: source.slug + '-' + n, title: (source.title + ' (copy)').slice(0, 80), status: 'draft', isBestSeller: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      variants: Object.fromEntries(Object.entries(source.variants).map(([key, v]) => { const { sku: _sku, ...rest } = v; return [key, { ...rest, qikinkSku: '', inStock: v.fulfillmentProvider === 'supplier' ? v.inStock : false }]; })),
    };
    await saveProduct(db, copy, id, actor, 'Duplicated ' + source.title);
    return json({ product: copy }, 201);
  }
  if (method === 'POST' && path === '/api/admin/products/bulk') {
    owner(actor);
    const { ids, changes } = await readBody<{ ids?: unknown; changes?: Record<string, unknown> }>(request);
    if (!Array.isArray(ids) || !ids.length || !changes) throw new ApiError(400, 'Choose at least one artwork and one change.');
    const catalog = await readRawCatalog(db), chosen = catalog.filter(p => ids.includes(p.id));
    const statements = [];
    for (const p of chosen) {
      const next: Product = { ...p, updatedAt: new Date().toISOString() };
      if (changes.status === 'active' || changes.status === 'draft' || changes.status === 'archived') next.status = changes.status;
      for (const flag of ['isBestSeller', 'isFeatured', 'isHotSelling'] as const) if (typeof changes[flag] === 'boolean') next[flag] = changes[flag] as boolean;
      const shelf = (['God Artworks', 'Religious Artworks', 'Astrological Artworks', 'Nature Artworks', 'Modern Artworks', 'Love Artworks'] as const).find(name => name === changes.category);
      if (shelf) next.category = shelf;
      if (typeof changes.inStock === 'boolean') next.variants = Object.fromEntries(Object.entries(p.variants).map(([k, v]) => [k, { ...v, inStock: changes.inStock as boolean && (v.fulfillmentProvider === 'supplier' || Boolean(v.qikinkSku)) }]));
      const before = await overrideOf(db, p.id);
      statements.push(putOverride(db, p.id, next), productLog(db, actor, p.id, 'Bulk change to ' + p.title, before, next));
    }
    if (statements.length) await db.batch(statements);
    return json({ changed: chosen.length });
  }
  if (method === 'POST' && path === '/api/admin/products/import') {
    owner(actor);
    const { products } = await readBody<{ products?: Record<string, unknown>[] }>(request, 2 * 1024 * 1024);
    if (!Array.isArray(products) || !products.length || products.length > 300) throw new ApiError(400, 'The file has no artworks to import, or more than 300.');
    const catalog = await readRawCatalog(db), ready: Product[] = [], problems: string[] = [];
    products.forEach((row, i) => {
      const existing = typeof row.id === 'string' ? catalog.find(p => p.id === row.id) : undefined;
      const parsed = parseProductBody({ ...existing, ...row, variants: { ...Object.fromEntries(Object.entries(existing?.variants ?? {})), ...(row.variants as object ?? {}) } }, existing);
      if ('error' in parsed) { problems.push('Artwork ' + (i + 1) + ' (' + String(row.title ?? row.id ?? '') + '): ' + parsed.error); return; }
      const clash = codeClash(parsed, [...catalog.filter(p => p.id !== parsed.id), ...ready]);
      if (clash) { problems.push('Artwork ' + (i + 1) + ': ' + clash); return; }
      ready.push({ ...parsed, updatedAt: new Date().toISOString() });
    });
    if (problems.length) return json({ error: 'Nothing was imported. Fix these and try again.', problems: problems.slice(0, 30) }, 400);
    await createBackup(db, 'Before importing ' + ready.length + ' artworks');
    const statements = [];
    for (const p of ready) statements.push(putOverride(db, p.id, p), productLog(db, actor, p.id, 'Imported ' + p.title, await overrideOf(db, p.id), p));
    await db.batch(statements);
    return json({ imported: ready.length });
  }

  const undo = path.match(/^\/api\/admin\/history\/(\d+)\/undo$/);
  if (method === 'POST' && undo) {
    owner(actor);
    const row = await db.prepare('SELECT * FROM change_log WHERE id = ?').bind(Number(undo[1])).first<{ kind: string; ref: string; summary: string; before: string | null; after: string | null }>();
    if (!row) throw new ApiError(404, 'That change is no longer in the history.');
    const before = row.before ? JSON.parse(row.before) : null;
    if (row.kind === 'product') {
      const state = before as { existed: boolean; payload: Product | null } | null;
      const restoreTo = state?.existed ? state.payload : undefined;
      const now = await overrideOf(db, row.ref);
      await db.batch([
        restoreTo === undefined ? db.prepare('DELETE FROM catalog_overrides WHERE id = ?').bind(row.ref) : putOverride(db, row.ref, restoreTo),
        productLog(db, actor, row.ref, 'Undid: ' + row.summary, now, restoreTo ?? null),
      ]);
    } else if (row.kind === 'coupon') {
      if (before) { const parsed = parseCoupon(before); if ('error' in parsed) throw new ApiError(409, parsed.error); await saveCoupon(db, parsed, actor); }
      else await deleteCoupon(db, row.ref, actor);
    } else if (row.kind === 'pricing' || row.kind === 'site') {
      if (before) await writeSetting(db, row.kind, before, actor, 'Undid: ' + row.summary);
      else { await db.prepare('DELETE FROM settings WHERE key = ?').bind(row.kind).run(); }
    } else throw new ApiError(400, 'This change cannot be undone from here. Restore a backup instead.');
    return json({ ok: true });
  }

  if (method === 'POST' && path === '/api/admin/backups') {
    owner(actor);
    const { note } = await readBody<{ note?: unknown }>(request);
    const id = await createBackup(db, typeof note === 'string' && note.trim() ? note.trim() : 'Backup taken by hand');
    return json({ id }, 201);
  }
  const backup = path.match(/^\/api\/admin\/backups\/([A-Za-z0-9-]+)(\/restore)?$/);
  if (backup && method === 'GET' && !backup[2]) {
    owner(actor);
    const data = await readBackup(db, backup[1]);
    if (!data) throw new ApiError(404, 'Backup not found.');
    return json(data, 200, { 'Content-Disposition': 'attachment; filename="bagabay-backup-' + backup[1] + '.json"' });
  }
  if (backup && method === 'POST' && backup[2]) {
    owner(actor);
    const data = await readBackup(db, backup[1]);
    if (!data) throw new ApiError(404, 'Backup not found.');
    await restoreSnapshot(db, data, actor, 'backup ' + backup[1]);
    return json({ ok: true });
  }
  if (method === 'POST' && path === '/api/admin/backups/upload') {
    owner(actor);
    const { backup: data } = await readBody<{ backup?: unknown }>(request, 4 * 1024 * 1024);
    try { await restoreSnapshot(db, data, actor, 'an uploaded backup file'); } catch (error) { throw new ApiError(400, error instanceof Error ? error.message : 'This file could not be restored.'); }
    return json({ ok: true });
  }
  return null;
}
