import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from './index.ts';
import { readCatalog, initializeDatabase, writeCatalogOverride, refreshOverrideCopy, COPY_REFRESH } from './database.ts';
import { INFO_PAGES } from '../src/data/legalPages.ts';
import { productPath, scriptJson } from '../src/utils/seo.ts';
import { COLLECTIONS } from '../src/data/collections.ts';
import { ARTICLES } from '../src/data/journal.ts';
import { displayName } from '../src/catalog/editorial.ts';

class SQLiteBinding {
  constructor() { this.db=new DatabaseSync(':memory:'); }
  prepare(sql) {
    const lazy=values => ({bind:(...next) => lazy(next),first:async () => this.db.prepare(sql).get(...values) ?? null,all:async () => ({results:this.db.prepare(sql).all(...values)}),run:async () => ({meta:{changes:Number(this.db.prepare(sql).run(...values).changes)}})});
    return lazy([]);
  }
  async batch(statements) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result=[]; for (const statement of statements) result.push(await statement.run()); this.db.exec('COMMIT'); return result; }
    catch(error) { this.db.exec('ROLLBACK'); throw error; }
  }
}
const template='<!doctype html><html><head><title>Old home title</title><meta name="description" content="old"><meta property="og:title" content="old"></head><body><div id="root"></div></body></html>';
async function fixture() {
  const env={DB:new SQLiteBinding(),ASSETS:{fetch:async request => new Response(new URL(request.url).pathname === '/index.html' ? template : 'static asset')},API_RATE_LIMIT:{limit:async () => ({success:true})}};
  await initializeDatabase(env.DB);
  return {env,products:await readCatalog(env.DB),get:(path,method='GET') => worker.fetch(new Request('https://bagabay.com'+path,{method}),env)};
}
test('sitemap follows live active products, includes policies, and excludes private routes',async () => {
  const {env,products,get}=await fixture();
  await writeCatalogOverride(env.DB,products[0].id,{...products[0],status:'draft'});
  const response=await get('/sitemap.xml'); const xml=await response.text();
  assert.equal(response.status,200); assert.match(response.headers.get('content-type'),/application\/xml/);
  assert.equal((xml.match(/<loc>/g)||[]).length,3+Object.keys(INFO_PAGES).length+products.length-1+COLLECTIONS.length+ARTICLES.length);
  assert.ok(!xml.includes(productPath(products[0])+'<'));
  for (const page of Object.values(INFO_PAGES)) assert.ok(xml.includes('https://bagabay.com'+page.path));
  assert.ok(!xml.includes('/admin')); assert.ok(!xml.includes('/api/'));
  assert.equal((xml.match(/<lastmod>/g)||[]).length,(xml.match(/<loc>/g)||[]).length);
});
test('product direct links return current D1 price, content, canonical, JSON-LD and image previews before JavaScript',async () => {
  const {env,products,get}=await fixture(); const p=structuredClone(products[0]); p.variants['20x30'].customPriceInr=1575;
  await writeCatalogOverride(env.DB,p.id,p);
  const response=await get(productPath(p)+'?utm_source=test'); const html=await response.text();
  assert.equal(response.status,200); assert.match(html,new RegExp('<h1>'+displayName(p)+'</h1>'));
  assert.ok(html.includes('href="https://bagabay.com'+productPath(p)+'"')); assert.ok(!html.includes('utm_source'));
  assert.ok(html.includes('"price":1575')); assert.ok(html.includes('"@type":"Product"')); assert.ok(html.includes('"@type":"BreadcrumbList"'));
  assert.ok(html.includes('property="og:image"')); assert.ok(html.includes('id="bb-catalog"'));
  assert.equal((html.match(/<title>/g)||[]).length,1); assert.ok(!html.includes('Old home title'));
});
test('unknown and draft products return actual 404 and noindex, while policy aliases redirect once',async () => {
  const {env,products,get}=await fixture(); await writeCatalogOverride(env.DB,products[0].id,{...products[0],status:'draft'});
  for (const path of ['/missing-page','/products/does-not-exist','/products/'+products[0].slug]) {
    const response=await get(path); assert.equal(response.status,404); assert.match(response.headers.get('x-robots-tag'),/noindex/);
  }
  const redirect=await get('/PRIVACY/'); assert.equal(redirect.status,301); assert.equal(redirect.headers.get('location'),'https://bagabay.com/privacy-policy');
  const page=await get('/privacy-policy'); assert.equal(page.status,200); assert.ok((await page.text()).includes('Effective date:'));
  const admin=await get('/admin'); assert.match(admin.headers.get('x-robots-tag'),/noindex/);
});
test('HTML and inline data safely escape catalog text and do not execute script tags',async () => {
  const {env,products,get}=await fixture(); const p={...products[0],title:'Art <script>alert(1)</script>',description:'</script><img src=x onerror=alert(1)> $&'};
  await writeCatalogOverride(env.DB,p.id,p);
  const html=await (await get(productPath(p))).text();
  assert.ok(html.includes('Art &lt;script&gt;')); assert.ok(!html.includes('<script>alert(1)'));
  assert.ok(!scriptJson(p).includes('</script>'));
  assert.ok(html.includes('$&'));
});
test('llms.txt lists live canvases with prices, and every response carries security headers',async () => {
  const {env,products,get}=await fixture();
  await writeCatalogOverride(env.DB,products[1].id,{...products[1],status:'draft'});
  const response=await get('/llms.txt'); const text=await response.text();
  assert.equal(response.status,200); assert.match(response.headers.get('content-type'),/text\/plain/);
  assert.ok(text.startsWith('# Baga Bay')); assert.ok(text.includes('https://bagabay.com'+productPath(products[0])+'): from ₹'));
  assert.ok(!text.includes(productPath(products[1])+')'));
  for (const path of ['/','/sitemap.xml','/robots.txt','/missing-page','/assets/app.js','/PRIVACY/']) {
    const headers=(await get(path)).headers;
    assert.equal(headers.get('x-content-type-options'),'nosniff',path); assert.match(headers.get('strict-transport-security'),/max-age=31536000/,path);
  }
});
test('robots publishes sitemap, HEAD has no body, and static files are not rewritten as pages',async () => {
  const {get}=await fixture(); const robots=await (await get('/robots.txt')).text();
  assert.match(robots,/Sitemap: https:\/\/bagabay.com\/sitemap.xml/);
  assert.match(robots,/Disallow: \/api\//);
  // /admin must stay crawlable: its noindex can only be read if robots.txt does not block it.
  assert.ok(!/Disallow: \/admin/.test(robots));
  for (const path of ['/shop','/sitemap.xml','/robots.txt']) { const response=await get(path,'HEAD'); assert.equal(response.status,200); assert.equal(await response.text(),''); }
  assert.equal(await (await get('/assets/app.js')).text(),'static asset');
});

test('home and /shop publish separate descriptions with self-referencing canonicals',async () => {
  const {get}=await fixture();
  const read=async path => { const html=await (await get(path)).text();
    return { desc:(html.match(/<meta name="description" content="([^"]*)"/)||[])[1],
             canonical:(html.match(/<link rel="canonical" href="([^"]*)"/)||[])[1],
             robots:(html.match(/<meta name="robots" content="([^"]*)"/)||[])[1] }; };
  const home=await read('/'); const shop=await read('/shop');
  assert.ok(home.desc&&shop.desc); assert.notEqual(home.desc,shop.desc);
  assert.equal(home.canonical,'https://bagabay.com/');
  assert.equal(shop.canonical,'https://bagabay.com/shop');
  assert.match(home.robots,/index/); assert.match(shop.robots,/index/);
});

test('one-time copy refresh brings seed copy in a catalog override up to date and keeps its prices',async () => {
  const db=new SQLiteBinding(); await initializeDatabase(db);
  const seed=(await readCatalog(db))[0];
  const stale=structuredClone(seed);
  stale.description=COPY_REFRESH[seed.id].description+' and the rest of the previous paragraph.';
  stale.subtitle=COPY_REFRESH[seed.id].subtitle;
  stale.variants['20x30'].customPriceInr=1575;
  await writeCatalogOverride(db,seed.id,stale);
  assert.equal(await refreshOverrideCopy(db),1);
  const after=(await readCatalog(db)).find(p => p.id===seed.id);
  assert.equal(after.description,seed.description);
  assert.equal(after.subtitle,seed.subtitle);
  assert.equal(after.variants['20x30'].priceInr,1575);
  assert.equal(await refreshOverrideCopy(db),0);
  await writeCatalogOverride(db,seed.id,{...seed,description:'Our own words about this canvas.'});
  assert.equal(await refreshOverrideCopy(db),0);
  assert.equal((await readCatalog(db)).find(p => p.id===seed.id).description,'Our own words about this canvas.');
});

test('earlier product addresses redirect once, permanently, and keep their query',async () => {
  const {products,get}=await fixture();
  for (const p of products) {
    const old=await get('/products/'+p.slug+'?utm_source=a');
    assert.equal(old.status,301,p.slug); assert.equal(old.headers.get('location'),'https://bagabay.com'+productPath(p)+'?utm_source=a');
    assert.equal((await get(productPath(p))).status,200);
  }
});
test('collections and journal are in the first HTML with their text, links and schema',async () => {
  const {get}=await fixture();
  for (const c of COLLECTIONS) { const r=await get('/collections/'+c.slug), html=await r.text(); assert.equal(r.status,200,c.slug); assert.ok(html.includes('<h1>'+c.h1)); assert.ok(html.includes('"ItemList"')); }
  for (const a of ARTICLES) { const r=await get('/journal/'+a.slug), html=await r.text(); assert.equal(r.status,200,a.slug); assert.ok(html.includes('"@type":"Article"')); assert.ok(html.includes('property="article:published_time"')); assert.ok(html.split('<p>').length>7&&html.includes('<h2>Sources</h2>')); }
  for (const path of ['/collections/nothing','/journal/nothing','/collections']) assert.equal((await get(path)).status,404,path);
  const home=await (await get('/')).text(); assert.ok(home.includes('"@type":"WebSite"')&&home.includes('"@type":"Organization"'));
});

test('the storefront omits private variant fields from HTML and JSON, while the full catalog remains intact', async () => {
  const { products, env, get } = await fixture();
  const p = products[0];
  Object.assign(p.variants['20x30'], { qikinkSku: 'v-PrivateFixture', supplierSku: 'PRIVATE', costInr: 100, minPriceInr: 300 });
  await writeCatalogOverride(env.DB, p.id, p);
  for (const path of ['/', productPath(p), '/api/products']) {
    const text = await (await get(path)).text();
    assert.doesNotMatch(text, /PrivateFixture|supplierSku|costInr|minPriceInr|qikinkSku|customPriceInr/);
    assert.match(text, /priceInr/);
  }
  assert.equal((await readCatalog(env.DB))[0].variants['20x30'].qikinkSku, 'v-PrivateFixture');
});

test('CRM login has its own non-cacheable, non-frameable document and script policy', async () => {
  const { get } = await fixture();
  const headers = (await get('/admin')).headers;
  assert.match(headers.get('cache-control'), /no-store/);
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(headers.get('content-security-policy'), /script-src 'self' 'nonce-/);
  assert.notEqual(headers.get('content-security-policy'), (await get('/admin')).headers.get('content-security-policy'));
});

test('every journal article has its own public sharing image and article schema image', async () => {
  const { pageSeo } = await import('../src/utils/seo.ts');
  for (const article of ARTICLES) {
    const page = pageSeo('/journal/' + article.slug, []);
    assert.equal(page.image, 'https://bagabay.com' + article.cover);
    assert.deepEqual(page.schema.find(s => s['@type'] === 'Article').image, [page.image]);
  }
});
