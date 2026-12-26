import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from './index.ts';
import { readCatalog, readRawCatalog, writeCatalogOverride } from './database.ts';
import { productPath } from '../src/utils/seo.ts';

const binding = () => {
  const db = new DatabaseSync(':memory:');
  const lazy = (sql, values) => ({ bind: (...next) => lazy(sql, next), first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }) });
  // DatabaseSync has one connection. Keep a D1 batch atomic across concurrent scheduler calls.
  return { prepare: sql => lazy(sql, []), batch: async list => {
    db.exec('BEGIN');
    try { const out = list.map(s => s.run()); db.exec('COMMIT'); return out; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  } };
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
/** Turns the seeded New Year codes on again, the way the owner would in admin. */
async function codesOn(owner) {
  const { coupons } = await (await owner('/api/admin/store')).json();
  for (const coupon of coupons.filter(c => c.code.startsWith('NEWYEAR'))) assert.equal((await owner('/api/admin/coupons/' + coupon.code, 'PUT', { coupon: { ...coupon, active: true } })).status, 200);
}
const quoteWith = call => async body => (await call('/api/checkout/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();

test('a price list change reaches the store, the product page and checkout at once, and can be undone', async () => {
  const { env, call, owner } = await fixture();
  const before = (await readCatalog(env.DB)).find(p => p.canvasFamily === 'square');
  const store = await (await owner('/api/admin/store')).json();
  assert.equal(store.role, 'owner');
  assert.deepEqual(store.coupons.map(c => c.code), ['NEWYEAR10', 'NEWYEAR20', 'NEWYEAR30']);
  const { prices, mrp } = store.pricing;
  assert.equal((await owner('/api/admin/pricing', 'PUT', { pricing: { ...store.pricing, prices: { ...prices, '18x18': { ...prices['18x18'], stretched: 2600 } }, mrp: { ...mrp, '18x18': { ...mrp['18x18'], stretched: 3100 } } } })).status, 200);
  const after = (await readCatalog(env.DB)).find(p => p.id === before.id);
  assert.equal(after.variants['18x18'].priceInr, 2600);
  assert.equal(after.variants['18x18'].mrpInr, 3100);
  assert.equal(after.variants['18x18-box-black'].priceInr, 3399);
  const html = await (await call(productPath(before))).text();
  assert.ok(html.includes('"price":2600'));
  const served = (await (await call('/api/products')).json()).products.find(p => p.id === before.id).variants['18x18'];
  assert.deepEqual([served.priceInr, served.mrpInr], [2600, 3100]);
  assert.equal((await quoteWith(call)({ items: [{ productId: before.id, size: '18x18', quantity: 2 }] })).totalInr, 5200);
  const { history } = await (await owner('/api/admin/store')).json();
  assert.equal(history[0].summary, 'Changed the price list');
  assert.equal((await owner('/api/admin/history/' + history[0].id + '/undo', 'POST')).status, 200);
  assert.equal((await readCatalog(env.DB)).find(p => p.id === before.id).variants['18x18'].priceInr, 2499);
});

test('checkout charges the price on the product page: the New Year codes no longer come off by themselves', async () => {
  const { env, call, owner } = await fixture();
  const catalog = await readCatalog(env.DB), portrait = catalog.find(p => p.canvasFamily === 'portrait'), square = catalog.find(p => p.canvasFamily === 'square');
  const quote = quoteWith(call), items = [{ productId: portrait.id, size: '24x36-floater-gold', quantity: 1 }, { productId: square.id, size: '36x36-box-black', quantity: 1 }];
  const bag = await quote({ items });
  assert.deepEqual([bag.subtotalInr, bag.discountInr, bag.totalInr, bag.couponCode, bag.options, bag.takesCodes], [9999 + 9999, 0, 19998, null, [], false]);
  assert.match((await quote({ items, couponCode: 'NEWYEAR30' })).problem, /not active/);
  const store = await (await owner('/api/admin/store')).json();
  assert.ok(store.coupons.every(c => !c.active));
  // A code that is only typed in still gets its field in the bag.
  assert.equal((await owner('/api/admin/coupons', 'POST', { coupon: { code: 'FRIEND5', kind: 'percent', value: 5, listed: false } })).status, 201);
  const hidden = await quote({ items });
  assert.deepEqual([hidden.totalInr, hidden.options, hidden.takesCodes], [19998, [], true]);
  assert.equal((await quote({ items, couponCode: 'friend5' })).discountInr, 1000);
});

test('a white frame can be bought for a product that was saved before white frames existed', async () => {
  const { env, call } = await fixture();
  const product = (await readRawCatalog(env.DB)).find(p => p.canvasFamily === 'landscape');
  await writeCatalogOverride(env.DB, product.id, { ...product, variants: Object.fromEntries(Object.entries(product.variants).filter(([key]) => !key.endsWith('-white'))) });
  const served = (await (await call('/api/products')).json()).products.find(p => p.id === product.id);
  assert.deepEqual([served.variants['24x36-floater-white'].priceInr, served.variants['24x36-floater-white'].mrpInr], [9999, 12000]);
  const bag = await quoteWith(call)({ items: [{ productId: product.id, size: '24x36-floater-white', quantity: 1 }, { productId: product.id, size: '24x36-box-white', quantity: 1 }] });
  assert.equal(bag.totalInr, 9999 + 7999);
});

test('moving the discount into the prices happens once, can be undone, and leaves the owner\'s own words and codes alone', async () => {
  const { env, call, owner } = await fixture();
  // The shop as it was before: codes on, and an offer bar saved in admin that names them.
  await codesOn(owner);
  assert.equal((await owner('/api/admin/coupons', 'POST', { coupon: { code: 'DIWALI15', kind: 'percent', value: 15 } })).status, 201);
  const { site } = await (await owner('/api/admin/store')).json();
  await owner('/api/admin/site', 'PUT', { site: { ...site, announcement: { active: true, messages: ['Our own line', 'NEWYEAR30: 30% off box and floater frames', 'NEWYEAR10: 10% off every canvas'] } } });
  await env.DB.prepare('DELETE FROM bagabay_schema WHERE version = 7').run();
  await Promise.all([call('/api/products'), call('/api/site')]);
  const after = await (await owner('/api/admin/store')).json();
  assert.deepEqual(after.coupons.map(c => [c.code, c.active]), [['NEWYEAR10', false], ['NEWYEAR20', false], ['NEWYEAR30', false], ['DIWALI15', true]]);
  assert.deepEqual(after.site.announcement.messages, ['Our own line', 'Up to 20% off every canvas, no code needed']);
  assert.ok(after.backups.some(b => b.note === 'Before the discount moved into the prices'));
  const turnedOff = after.history.filter(h => h.actor === 'Shop update' && h.summary.startsWith('Turned off coupon NEWYEAR30'));
  assert.equal((await owner('/api/admin/history/' + turnedOff[0].id + '/undo', 'POST')).status, 200);
  await call('/api/products');
  const undone = await (await owner('/api/admin/store')).json();
  assert.deepEqual(undone.coupons.filter(c => c.active).map(c => c.code), ['NEWYEAR30', 'DIWALI15'], 'a code the owner turns on again stays on');
  assert.equal(undone.history.filter(h => h.summary.startsWith('Turned off coupon NEWYEAR10')).length, 2, 'once for the new shop, once for this step, never per request');
});

test('checkout quotes recommend the best coupon, accept a chosen one, and refuse what does not apply', async () => {
  const { env, call, owner } = await fixture();
  await codesOn(owner);
  const square = (await readCatalog(env.DB)).find(p => p.canvasFamily === 'square');
  const quote = quoteWith(call);
  const items = [{ productId: square.id, size: '18x18-floater-gold', quantity: 1 }];
  const best = await quote({ items });
  assert.equal(best.couponCode, 'NEWYEAR30');
  assert.equal(best.totalInr, 4399 - 1320);
  assert.equal(best.options.length, 3);
  const chosen = await quote({ items, couponCode: 'newyear10' });
  assert.equal(chosen.couponCode, 'NEWYEAR10');
  assert.equal(chosen.discountInr, 440);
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
  await owner('/api/admin/pricing', 'PUT', { pricing: { ...store.pricing, prices: { ...store.pricing.prices, '18x18': { stretched: 2499, box: 4000, floater: 4399 } } } });
  assert.equal((await readCatalog(env.DB)).find(p => p.canvasFamily === 'square').variants['18x18-box-black'].priceInr, 4000);
  assert.equal((await owner('/api/admin/backups/' + id + '/restore', 'POST')).status, 200);
  const square = (await readCatalog(env.DB)).find(p => p.canvasFamily === 'square');
  assert.equal(square.variants['18x18-box-black'].priceInr, 3399);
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
  await codesOn(owner);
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

test('owner can override and restore a single SEO listing without overwriting the store', async()=>{
  const {owner,staff,call}=await fixture(),url='/api/admin/seo', edit={route:'/shop',title:'New shop title',description:'A description for the shop.'};
  assert.equal((await staff(url,'PATCH',edit)).status,403);
  assert.equal((await owner(url,'PATCH',{...edit,route:'/admin'})).status,400);
  assert.equal((await owner(url,'PATCH',edit)).status,200);
  assert.match(await (await call('/shop')).text(),/<title>New shop title<\/title>/);
  assert.equal((await owner(url,'PATCH',{route:'/shop',reset:true})).status,200);
  assert.doesNotMatch(await (await call('/shop')).text(),/New shop title/);
});

test('owner-only tracking configuration persists, supports off and never returns secrets or arbitrary script',async()=>{
  const {owner,staff,call,env}=await fixture(),path='/api/admin/integrations';
  env.META_PIXEL_ID='1234567';env.SHIPROCKET_API_PASSWORD='private-fixture';
  const initial=await (await owner(path)).json();
  assert.equal(initial.pixel,'1234567');
  assert.equal(initial.shipping.enabled,false);
  assert.equal((await call(path)).status,401);
  assert.equal((await staff(path,'PUT',initial)).status,403);
  assert.equal((await staff(path,'POST',{})).status,403);
  assert.equal((await owner(path,'PUT',{...initial,pixel:'<script>'})).status,400);
  assert.equal((await owner(path,'PUT',{...initial,shipping:{...initial.shipping,enabled:true}})).status,409);
  const change={...initial,pixel:'123456789002',gaEnabled:true,ga4:'G-ASDFG'};
  assert.equal((await owner(path,'PUT',change)).status,200);
  const config=async()=> (await call('/api/analytics/config')).json();
  assert.deepEqual(await config(),{meta:change.pixel,ga4:change.ga4});
  assert.equal((await owner(path,'PUT',{...change,metaEnabled:false})).status,200);
  assert.deepEqual(await config(),{meta:null,ga4:change.ga4});
  assert.doesNotMatch(await (await owner(path)).text(),/private-fixture/);
  assert.doesNotMatch(await (await owner('/api/admin/store')).text(),/private-fixture/);
});

test('Shiprocket gates by verified paid order, six-hour window, activation, supplier and single claim, including ambiguous results', async()=>{
  const {owner,env}=await fixture(),{syncShipping}=await import('./integrations.ts');
  Object.assign(env,{SHIPROCKET_API_EMAIL:'test@example.invalid',SHIPROCKET_API_PASSWORD:'secret-test',CHECKOUT_ENABLED:'true',RAZORPAY_MODE:'live'});
  const path='/api/admin/integrations', initial=await (await owner(path)).json();
  const instant=hours=>new Date(Date.now()-hours*3600000).toISOString();
  const original=globalThis.fetch,requests=[];
  globalThis.fetch=async(url,opts)=>{
    if(url.endsWith('auth/login')) return Response.json({token:'test-token'});
    assert.ok(url.endsWith('/orders/create/adhoc'));
    assert.equal(opts.headers.Authorization,'Bearer test-token');
    const obj=JSON.parse(opts.body);
    requests.push(obj);
    if(obj.order_id==='ambiguous') throw new Error('No response');
    return Response.json({order_id:101,shipment_id:104});
  };
  try{
    const setup={...initial,shipping:{pickup:'Studio',length:30,breadth:32,height:12,weight:1.5,enabled:true,since:instant(72)}};
    assert.equal((await owner(path,'POST',{})).status,200);
    const installed=await (await owner(path,'PUT',setup)).json();
    assert.ok(Date.parse(installed.shipping.since)>Date.now()-60000,'cannot backdate activation');
    await env.DB.prepare("UPDATE crm_integrations SET payload=json_set(payload,'$.shipping.since',?)").bind(instant(24)).run();
    const supplier={title:'Lotus',internalSku:'BB-LOTUS',quantity:1,unitPriceInr:1000,fulfillmentProvider:'supplier',discountInr:50};
    for(const id of ['valid','ambiguous','cancelled','mixed','young','old','test','unverified','shipped','refund','unpaid','provider']){
      const at=instant(id==='young'?3:id==='old'?30:8);
      const o={id,orderNumber:id,createdAt:at,paidAt:at,shippingAddress:{firstName:'Test',lastName:'Buyer',email:'test@example.invalid',phone:'0000000000',zip:'000000'},gateway:'Prepaid',
        status:['cancelled','shipped'].includes(id)?id:'pending',paymentStatus:id==='unpaid'?'pending':'paid',paymentProvider:'razorpay',
        razorpayPaymentId:id,razorpayOrderId:id,subtotalInr:1000,discountInr:50,shippingInr:10,totalInr:960,
        finance:id==='refund'?{refundInr:200}:undefined,qikinkSyncState:'not_synced',
        items:id==='mixed'?[supplier,{fulfillmentProvider:'qikink'}]:id==='provider'?[{}]:[supplier]};
      await env.DB.prepare('INSERT INTO orders (id,order_number,request_key,request_hash,created_at,is_test,payload) VALUES (?,?,?,?,?,?,?)').bind(id,id,id,id,at,Number(id==='test'),JSON.stringify(o)).run();
      await env.DB.prepare("INSERT INTO payment_checkouts(id,request_key,request_hash,mode,key_id,state,order_payload,created_at,razorpay_order_id,payment_id) VALUES(?,?,?,'live','k','paid','{}',?,?,?)").bind(id,id,id,at,id,id==='unverified'?'wrong':id).run();
    }
    await Promise.all([syncShipping(env),syncShipping(env)]);
    await syncShipping(env);
    assert.deepEqual(requests.map(r=>r.order_id).sort(),['ambiguous','valid']);
    assert.equal(requests[0].sub_total,950);
    assert.equal(requests[0].pickup_location,'Studio');
    assert.equal(requests[0].order_items[0].sku,'BB-LOTUS');
    const {orders}=await (await owner('/api/admin/dashboard')).json();
    assert.equal(orders.find(o=>o.id==='valid').shiprocket.shipmentId,'104');
    assert.equal(orders.find(o=>o.id==='ambiguous').shiprocket.state,'review');
    assert.equal((await owner(path,'PUT',initial)).status,200);
    assert.equal((await (await owner(path)).json()).shipping.since,null);
  } finally {globalThis.fetch=original;}
});
