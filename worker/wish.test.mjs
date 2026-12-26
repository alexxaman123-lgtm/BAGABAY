import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './index.ts';

const page = '<!doctype html><html><head><base href="/wishtovishnuji/"></head><body><form id="wish"></form></body></html>', shell = '<!doctype html><html><body><div id="root"></div></body></html>';
function fixture(built = true) {
  const asked = [];
  const env = { ASSETS: { fetch: async (request) => {
    const path = new URL(request.url).pathname; asked.push(path);
    if (built && path === '/wishtovishnuji/') return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (built && path === '/wishtovishnuji/story.js') return new Response('begin()', { headers: { 'Content-Type': 'text/javascript' } });
    if (built && path === '/wishtovishnuji/figure.bin') return new Response(null, { status: 304 });
    return new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  } } };          // no database here: the wish page must never need one
  return { asked, get: (path, init) => worker.fetch(new Request('https://bagabay.com' + path, init), env) };
}

test('bagabay.com/wishtovishnuji shows the wish page and forbids it to send anything', async () => {
  const { get } = fixture(), answer = await get('/wishtovishnuji');
  assert.equal(answer.status, 200); assert.match(answer.headers.get('content-type'), /text\/html/); assert.match(await answer.text(), /id="wish"/);
  const policy = answer.headers.get('content-security-policy');
  for (const rule of ["default-src 'none'", "connect-src 'self'", "media-src 'self' blob:", "form-action 'none'", "script-src 'self'"]) assert.ok(policy.includes(rule), rule);
  assert.equal(answer.headers.get('x-robots-tag'), null); assert.equal(answer.headers.get('set-cookie'), null);
  const head = await get('/wishtovishnuji', { method: 'HEAD' }); assert.equal(head.status, 200); assert.equal(await head.text(), '');
});

test('there is one address: slash and index.html lead to it', async () => {
  const { get } = fixture();
  for (const path of ['/wishtovishnuji/', '/wishtovishnuji/index.html', '/wishtoVishnuji', '/WishToVishnuji/', '/wish-to-vishnuji', '/wish-to-vishnuji/', '/Wish-To-Vishnu', '/wishtovishnu']) { const r = await get(path); assert.equal(r.status, 301, path); assert.equal(r.headers.get('location'), 'https://bagabay.com/wishtovishnuji'); }
  assert.equal((await get('/wishtovishnuji/?a=1')).headers.get('location'), 'https://bagabay.com/wishtovishnuji?a=1');
});

test('a page that is still open from the first address finds its files', async () => {
  const r = await fixture().get('/wish-to-vishnuji/figure.bin'); assert.equal(r.status, 301); assert.equal(r.headers.get('location'), 'https://bagabay.com/wishtovishnuji/figure.bin');
});

test('its files are served, anything else below it is a real 404', async () => {
  const { get } = fixture(), script = await get('/wishtovishnuji/story.js');
  assert.equal(script.status, 200); assert.equal(await script.text(), 'begin()'); assert.equal((await get('/wishtovishnuji/figure.bin')).status, 304);
  for (const path of ['/wishtovishnuji/missing.js', '/wishtovishnuji/deeper/story.js', '/wishtovishnuji/readme.md', '/wishtovishnuji/.env', '/wishtovishnuji/story.js.map']) assert.equal((await get(path)).status, 404, path);
});

test('a wish cannot be sent to the shop, and an unbuilt page is not the shop in disguise', async () => {
  assert.equal((await fixture().get('/wishtovishnuji', { method: 'POST', body: 'w=a+secret+wish' })).status, 405);
  assert.equal((await fixture(false).get('/wishtovishnuji')).status, 404);
});
