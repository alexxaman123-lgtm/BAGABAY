import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { COLLECTIONS, collectionPath, collectionsWith, publishedCollections, worksIn } from '../data/collections';
import { ARTICLES, articlePath, findArticle, JOURNAL } from '../data/journal';
import { ARTICLE_TEXT, type Block } from '../data/journalArticles';
import { resolveInfoPageFromPath } from '../data/legalPages';
import { buildSitemap, pageSeo, productPath, sitemapEntries } from '../utils/seo';
import { artworkAlt, displayName, editorial, findBySlug, smallArtwork } from './editorial';
import { INITIAL_PRODUCTS as PRODUCTS } from './products';

const unique = (values: string[], what: string) => assert.equal(new Set(values).size, values.length, 'repeated ' + what);

test('every product has its own name, address, title, description and alt text', () => {
  for (const p of PRODUCTS) {
    const e = editorial(p);
    assert.ok(e, p.slug);
    assert.match(e.path, /^[a-z0-9-]+$/);
    // Premium names: at most four words, short enough to sit on one or two lines of a card.
    assert.ok(displayName(p).split(/\s+/).length <= 4 && displayName(p).length <= 28, 'short name ' + p.slug);
    assert.ok(e.seoTitle.length <= 68, 'title length ' + p.slug + ' ' + e.seoTitle.length);
    assert.ok(e.seoDescription.length >= 90 && e.seoDescription.length <= 165, 'description length ' + p.slug + ' ' + e.seoDescription.length);
    assert.ok(artworkAlt(p).length > 20);
    assert.ok(existsSync('public' + smallArtwork(p.imageUrl)), 'small copy of ' + p.imageUrl);
  }
  unique(PRODUCTS.map(displayName), 'name'); unique(PRODUCTS.map(productPath), 'address');
  unique(PRODUCTS.map(p => editorial(p)!.seoTitle), 'title'); unique(PRODUCTS.map(p => editorial(p)!.seoDescription), 'description'); unique(PRODUCTS.map(artworkAlt), 'alt');
});

test('old and new product addresses reach the same product and name one canonical address', () => {
  for (const p of PRODUCTS) {
    const path = productPath(p);
    assert.equal(findBySlug(PRODUCTS, p.slug), p);
    assert.equal(findBySlug(PRODUCTS, path.slice('/products/'.length)), p);
    assert.equal(pageSeo('/products/' + p.slug, PRODUCTS).canonicalPath, path);
    assert.equal(pageSeo(path, PRODUCTS).canonicalPath, path);
  }
  assert.equal(findBySlug(PRODUCTS, 'nothing-here'), undefined);
});

test('a product added in the admin panel still gets a page from its own data', () => {
  const added = { ...PRODUCTS[0], id: 'new', slug: 'a-new-canvas', title: 'A New Canvas' };
  const seo = pageSeo('/products/a-new-canvas', [added]);
  assert.equal(seo.notFound, false); assert.equal(seo.canonicalPath, '/products/a-new-canvas'); assert.match(seo.title, /A New Canvas/);
  assert.equal(displayName(added), 'A New');
});

test('collections hold real products and appear only while they have at least three', () => {
  unique(COLLECTIONS.map(c => c.slug), 'collection');
  for (const c of COLLECTIONS) {
    assert.equal(worksIn(c, PRODUCTS).length, c.works.length, c.slug + ' lists a missing product');
    assert.ok(c.works.length >= 3 && c.sections.length >= 2 && c.questions.length >= 1);
    assert.ok(c.seoTitle.length <= 68 && c.seoDescription.length <= 165, c.slug + ' ' + c.seoTitle.length + ' ' + c.seoDescription.length);
    for (const slug of c.journal) assert.ok(findArticle(slug), slug);
    for (const slug of c.related) assert.ok(COLLECTIONS.some(x => x.slug === slug), slug);
  }
  const few = PRODUCTS.filter(p => !COLLECTIONS.find(c => c.slug === 'seven-horses-paintings')!.works.includes(p.slug));
  assert.ok(!publishedCollections(few).some(c => c.slug === 'seven-horses-paintings'));
  assert.equal(pageSeo('/collections/seven-horses-paintings', few).notFound, true);
});

test('every artwork hangs in at least one collection, and each collection is shown by a work of its own', () => {
  for (const p of PRODUCTS) assert.ok(collectionsWith(p).length, p.slug + ' is in no collection');
  for (const c of COLLECTIONS) assert.ok(c.works.includes(c.cover), c.slug);
  unique(COLLECTIONS.map(c => c.cover), 'collection cover');
});

test('twelve articles are complete, with covers, sources and links that lead somewhere', () => {
  assert.equal(ARTICLES.length, 12);
  assert.deepEqual(Object.keys(ARTICLE_TEXT).sort(), ARTICLES.map(a => a.slug).sort());
  unique(ARTICLES.map(a => a.seoTitle), 'title'); unique(ARTICLES.map(a => a.description), 'description');
  const words = (b: Block): string => typeof b === 'string' ? b : 'h' in b ? b.h : 'ul' in b ? b.ul.join(' ') : 'ol' in b ? b.ol.join(' ') : [...b.table.head, ...b.table.rows.flat()].join(' ');
  const known = new Set(['/', '/shop', JOURNAL.path, ...PRODUCTS.map(productPath), ...COLLECTIONS.map(c => collectionPath(c.slug)), ...ARTICLES.map(a => articlePath(a.slug))]);
  for (const a of ARTICLES) {
    const { blocks, sources } = ARTICLE_TEXT[a.slug], text = blocks.map(words).join(' '), count = text.split(/\s+/).length;
    assert.ok(count > 350, a.slug + ' is only ' + count + ' words');
    assert.ok(Math.abs(a.minutes - count / 200) <= 1.2, a.slug + ' says ' + a.minutes + ' minutes for ' + count + ' words');
    assert.ok(sources.length && sources.every(s => /^https?:\/\//.test(s.url)));
    assert.ok(a.description.length <= 165, a.slug + ' ' + a.description.length);
    for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) assert.ok(known.has(href) || resolveInfoPageFromPath(href), a.slug + ' links to ' + href);
    for (const slug of a.works) assert.ok(PRODUCTS.some(p => p.slug === slug), slug);
    for (const slug of a.related) assert.ok(findArticle(slug) && slug !== a.slug, slug);
    assert.ok(COLLECTIONS.some(c => c.slug === a.collection));
    for (const file of [a.cover, a.cover.replace('.webp', '-sm.webp')]) assert.ok(existsSync('public' + file), file);
  }
});

test('structured data states real prices and nothing invented', () => {
  for (const p of PRODUCTS) {
    const product = pageSeo(productPath(p), PRODUCTS).schema.find(s => s['@type'] === 'Product') as { offers: { '@type': string; price: number; sku: string; hasMerchantReturnPolicy: { returnPolicyCountry: string } }[] };
    assert.deepEqual(product.offers.map(o => o.price), Object.values(p.variants).map(v => v.priceInr));
    for (const o of product.offers) { assert.equal(o['@type'], 'Offer'); assert.ok(o.price > 0 && o.sku); assert.equal(o.hasMerchantReturnPolicy.returnPolicyCountry, 'IN'); }
    assert.ok(!('aggregateRating' in product) && !('review' in product));
  }
  for (const path of ['/', '/shop', JOURNAL.path, articlePath(ARTICLES[0].slug), collectionPath(COLLECTIONS[0].slug)]) assert.ok(!JSON.stringify(pageSeo(path, PRODUCTS).schema).includes('undefined'));
});

test('the sitemap lists each indexable page once, at its canonical address', () => {
  const paths = [...buildSitemap(PRODUCTS).matchAll(/<loc>https:\/\/bagabay\.com([^<]*)<\/loc>/g)].map(m => m[1]);
  unique(paths, 'address');
  const titles = paths.map(path => { const seo = pageSeo(path, PRODUCTS); assert.ok(!seo.notFound && !seo.noindex && seo.canonicalPath === (path || '/'), path); return seo.title; });
  unique(titles, 'page title');
});

test('search snippets fit: titles up to 60 characters, descriptions 70 to 160', () => {
  const misfits = sitemapEntries(PRODUCTS).map(({ path }) => ({ path, seo: pageSeo(path, PRODUCTS) }))
    .filter(({ seo }) => seo.title.length > 60 || seo.description.length < 70 || seo.description.length > 160)
    .map(({ path, seo }) => path + ' (title ' + seo.title.length + ', description ' + seo.description.length + ')');
  assert.deepEqual(misfits, []);
});

test('every sitemap address has a real W3C lastmod, and products list their pictures', () => {
  const entries = sitemapEntries(PRODUCTS);
  for (const e of entries) assert.match(e.lastmod, /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}Z)?$/, e.path);
  for (const p of PRODUCTS) assert.ok(entries.find(e => e.path === productPath(p))!.images.includes('https://bagabay.com' + p.imageUrl), p.slug);
  const edited = { ...PRODUCTS[0], updatedAt: '2030-01-02T03:04:05.678Z' };
  const after = sitemapEntries([edited, ...PRODUCTS.slice(1)]);
  assert.equal(after.find(e => e.path === productPath(edited))!.lastmod, '2030-01-02T03:04:05Z');
  assert.equal(after.find(e => e.path === '/shop')!.lastmod, '2030-01-02T03:04:05Z');
  assert.equal(after.find(e => e.path === '/journal')!.lastmod, entries.find(e => e.path === '/journal')!.lastmod);
  const xml = buildSitemap(PRODUCTS);
  assert.ok(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
  assert.equal((xml.match(/<url>/g) || []).length, (xml.match(/<lastmod>/g) || []).length);
});
