import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from './index.ts';
import { readCatalog } from './database.ts';
import { productPath } from '../src/utils/seo.ts';

const binding = () => {
  const db = new DatabaseSync(':memory:');
  const lazy = (sql, values) => ({ bind: (...next) => lazy(sql, next), first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }) });
  return { prepare: sql => lazy(sql, []), batch: async list => { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
};
const template = '<!doctype html><html><head><title>x</title></head><body><div id="root"></div></body></html>';
async function fixture() {
  const env = { DB: binding(), ADMIN_PASSWORD: 'owner-password-1', ADMIN_STAFF_PASSWORD: 'staff-password-1', API_RATE_LIMIT: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async () => new Response(template) } };
  const call = (path, init = {}) => worker.fetch(new Request('https://bagabay.com' + path, init), env);
  const login = async password => {
    const response = await call('/api/admin/login', { method: 'POST', headers: { Origin: 'https://bagabay.com', 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
    return { Cookie: response.headers.get('set-cookie').split(';')[0], Authorization: 'Bearer ' + (await response.json()).token };
  };
  const as = auth => (path, method = 'GET', body) => call(path, { method, headers: { Origin: 'https://bagabay.com', ...auth, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { env, call, owner: as(await login('owner-password-1')), staff: as(await login('staff-password-1')) };
}

test('a price list change reaches the store, the product page and checkout at once, and can be undone', async () => {
  const { env, call, owner } = await fixture();
  const before = (await readCatalog(env.DB)).find(p => p.canvasFamily === 'square');
  const store = await (await owner('/api/admin/store')).json();
  assert.equal(store.role, 'owner');
  assert.deepEqual(store.coupons.map(c => c.code), ['NEWYEAR10', 'NEWYEAR20', 'NEWYEAR30']);
  assert.equal((await owner('/api/admin/pricing', 'PUT', { pricing: { ...store.pricing, base: { ...store.pricing.base, '18x18': 3000 } } })).status, 200);
  const after = (await readCatalog(env.DB)).find(p => p.id === before.id);
  assert.equal(after.variants['18x18'].priceInr, 3000);
  assert.equal(after.variants['18x18-box-black'].priceInr, Math.round(3000 * 1.45));
  const html = await (await call(productPath(before))).text();
  assert.ok(html.includes('"price":3000'));
  const { history } = await (await owner('/api/admin/store')).json();
  assert.equal(history[0].summary, 'Changed the price list');
  assert.equal((await owner('/api/admin/history/' + history[0].id + '/undo', 'POST')).status, 200);
  assert.equal((await readCatalog(env.DB)).find(p => p.id === before.id).variants['18x18'].priceInr, 2858);
});

test('checkout quotes recommend the best coupon, accept a chosen one, and refuse what does not apply', async () => {
  const { env, call } = await fixture();
  const square = (await readCatalog(env.DB)).find(p => p.canvasFamily === 'square');
  const quote = async body => (await call('/api/checkout/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  const items = [{ productId: square.id, size: '18x18-floater-gold', quantity: 1 }];
  const best = await quote({ items });
  assert.equal(best.couponCode, 'NEWYEAR30');
  assert.equal(best.totalInr, 8288);
  assert.equal(best.options.length, 3);
  const chosen = await quote({ items, couponCode: 'newyear10' });
  assert.equal(chosen.couponCode, 'NEWYEAR10');
  assert.equal(chosen.discountInr, 1184);
  const none = await quote({ items, none: true });
  assert.equal(none.discountInr, 0);
  const stretched = await quote({ items: [{ productId: square.id, size: '18x18', quantity: 1 }], couponCode: 'NEWYEAR30' });
  assert.equal(stretched.couponCode, null);
  assert.match(stretched.problem, /box and floater/);
  const bad = await quote({ items, couponCode: 'NOPE' });
  assert.match(bad.problem, /not valid/);
});

test('coupons are managed by the owner only; staff can read but not change the store', async () => {
  const { owner, staff } = await fixture();
  const coupon = { code: 'DIWALI15', title: '15% off', kind: 'percent', value: 15, frames: ['box'], listed: false };
  assert.equal((await staff('/api/admin/coupons', 'POST', { coupon })).status, 403);
  assert.equal((await staff('/api/admin/pricing', 'PUT', { pricing: {} })).status, 403);
  assert.equal((await staff('/api/admin/store')).status, 200);
  assert.equal((await owner('/api/admin/coupons', 'POST', { coupon })).status, 201);
  assert.equal((await owner('/api/admin/coupons', 'POST', { coupon })).status, 409);
  assert.equal((await owner('/api/admin/coupons/DIWALI15', 'PUT', { coupon: { ...coupon, value: 95 } })).status, 400);
  assert.equal((await owner('/api/admin/coupons/DIWALI15', 'PUT', { coupon: { ...coupon, active: false } })).status, 200);
  const { coupons } = await (await owner('/api/admin/store')).json();
  assert.equal(coupons.find(c => c.code === 'DIWALI15').active, false);
  assert.equal((await owner('/api/admin/coupons/DIWALI15', 'DELETE')).status, 200);
});

test('products: own codes stay unique, copies start as drafts, bulk changes and imports are all-or-nothing', async () => {
  const { env, owner } = await fixture();
  const [a, b] = await readCatalog(env.DB);
  const key = Object.keys(a.variants)[0];
  const clash = await owner('/api/admin/products/' + b.id, 'PUT', { ...b, variants: { ...b.variants, [Object.keys(b.variants)[0]]: { ...Object.values(b.variants)[0], sku: a.variants[key].sku } } });
  assert.equal(clash.status, 409);
  const copy = await (await owner('/api/admin/products/' + a.id + '/duplicate', 'POST')).json();
  assert.equal(copy.product.status, 'draft');
  assert.notEqual(copy.product.slug, a.slug);
  assert.equal((await owner('/api/admin/products/bulk', 'POST', { ids: [a.id, b.id], changes: { isBestSeller: false, status: 'archived' } })).status, 200);
  const after = await readCatalog(env.DB);
  assert.ok(after.filter(p => [a.id, b.id].includes(p.id)).every(p => p.status === 'archived' && !p.isBestSeller));
  const bad = await (await owner('/api/admin/products/import', 'POST', { products: [{ id: a.id, title: 'Fine name' }, { title: '' }] })).json();
  assert.match(bad.error, /Nothing was imported/);
  assert.equal((await readCatalog(env.DB)).find(p => p.id === a.id).title, a.title);
  const good = await (await owner('/api/admin/products/import', 'POST', { products: [{ id: a.id, title: 'Mahadev in Meditation', status: 'active' }] })).json();
  assert.equal(good.imported, 1);
  assert.equal((await readCatalog(env.DB)).find(p => p.id === a.id).title, 'Mahadev in Meditation');
});

test('backups capture the store and restore it, keeping a backup of what they replace', async () => {
  const { env, owner } = await fixture();
  const { id } = await (await owner('/api/admin/backups', 'POST', { note: 'Before the sale' })).json();
  const store = await (await owner('/api/admin/store')).json();
  await owner('/api/admin/pricing', 'PUT', { pricing: { ...store.pricing, boxMultiplier: 2 } });
  assert.equal((await owner('/api/admin/backups/' + id + '/restore', 'POST')).status, 200);
  const square = (await readCatalog(env.DB)).find(p => p.canvasFamily === 'square');
  assert.equal(square.variants['18x18-box-black'].priceInr, 4144);
  const { backups } = await (await owner('/api/admin/store')).json();
  assert.ok(backups.some(b => b.note.startsWith('Before restoring')));
  const file = await (await owner('/api/admin/backups/' + id)).json();
  assert.equal(file.version, 1);
  assert.equal((await owner('/api/admin/backups/upload', 'POST', { backup: { nonsense: true } })).status, 400);
});

test('site content is saved through admin and served to the store', async () => {
  const { call, owner } = await fixture();
  const { site } = await (await owner('/api/admin/store')).json();
  const next = { ...site, announcement: { active: true, messages: ['Free gift wrap this week'] }, shipping: { chargeInr: 99, freeAboveInr: 3000 }, hero: { ...site.hero, line1: 'Sacred <b>art</b>' } };
  assert.equal((await owner('/api/admin/site', 'PUT', { site: next })).status, 200);
  const served = (await (await call('/api/site')).json()).site;
  assert.deepEqual(served.announcement.messages, ['Free gift wrap this week']);
  assert.equal(served.shipping.chargeInr, 99);
});

test('website content saved in admin reaches the first HTML, the site API and the policy pages, without a deploy', async () => {
  const { call, owner } = await fixture();
  const site = (await (await owner('/api/admin/store')).json()).site;
  site.hero.line1 = 'Divine art.';
  site.announcement.messages = ['Free gift wrap this week'];
  site.pages['shipping-policy'] = { title: 'Delivery across India' };
  site.collections['god-paintings'] = { name: 'Deity paintings' };
  site.seo['/shop'] = { title: 'Every canvas we make | Baga Bay' };
  assert.equal((await owner('/api/admin/site', 'PUT', { site })).status, 200);
  const home = await (await call('/')).text();
  assert.ok(home.includes('id="bb-site"') && home.includes('Divine art.') && home.includes('Free gift wrap this week'));
  assert.ok(home.includes('"code":"NEWYEAR30"'), 'listed offers travel with the page');
  assert.ok(!home.includes('allItemsAboveInr":null,"maxDiscountInr'), 'admin-only coupon fields stay on the server');
  assert.match(await (await call('/shipping-policy')).text(), /<h1>Delivery across India<\/h1>/);
  assert.match(await (await call('/collections/god-paintings')).text(), /Deity paintings/);
  assert.match(await (await call('/shop')).text(), /<title>Every canvas we make \| Baga Bay<\/title>/);
  const api = await (await call('/api/site')).json();
  assert.equal(api.site.hero.line1, 'Divine art.');
  assert.ok(api.offers.every(o => !('usageLimit' in o) && !('used' in o)));
  // Back to the written text when the change is removed.
  delete site.pages['shipping-policy'];
  await owner('/api/admin/site', 'PUT', { site });
  assert.doesNotMatch(await (await call('/shipping-policy')).text(), /Delivery across India/);
});
