import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './index.ts';
import { htmlRedirectTarget, secureRedirectTarget } from './canonical.ts';

const shell = '<!doctype html><html><head><title>BagaBay — Good Vibes. Great Walls. Astrological Wall Art</title><meta name="description" content="old"></head><body><div id="root"></div></body></html>';

function fixture() {
  const env = {
    ASSETS: {
      fetch: async (request) => {
        const path = new URL(request.url).pathname;
        if (path === '/assets/index-abc.js') return new Response('console.log(1)', { headers: { 'Content-Type': 'application/javascript' } });
        // Cloudflare Pages serves the built index.html for both /index.html and
        // every file path it cannot find (not_found_handling: single-page-application).
        return new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      },
    },
    API_RATE_LIMIT: { limit: async () => ({ success: true }) },
  };
  return {
    env,
    get: (path, init) => worker.fetch(new Request('https://bagabay.com' + path, init), env),
    at: (url, init) => worker.fetch(new Request(url, init), env),
  };
}

test('legacy .html and .htm URLs redirect once to the path the app serves', async () => {
  const { get } = fixture();
  const cases = [
    ['/about-us.html', 'https://bagabay.com/about-us'],
    ['/index.html', 'https://bagabay.com/'],
    ['/shop/index.html', 'https://bagabay.com/shop'],
    ['/products/foo.html?utm_source=test', 'https://bagabay.com/products/foo?utm_source=test'],
    ['/FAQ.HTM', 'https://bagabay.com/FAQ'],
  ];
  for (const [from, to] of cases) {
    const response = await get(from);
    assert.equal(response.status, 301, from);
    assert.equal(response.headers.get('location'), to);
  }
  assert.equal(htmlRedirectTarget('/.html'), null);
  assert.equal(htmlRedirectTarget('/shop'), null);
});

test('file paths that are not real assets answer 404 noindex, not the canonical-less SPA shell', async () => {
  const { get } = fixture();
  for (const path of ['/missing.js', '/assets/nope.png', '/uploads/nope.webp', '/random-xyz.htmlx', '/.html']) {
    const response = await get(path);
    assert.equal(response.status, 404, path);
    assert.match(response.headers.get('x-robots-tag'), /noindex/, path);
    assert.match(response.headers.get('content-type'), /text\/html/, path);
    const body = await response.text();
    assert.ok(!body.includes('Good Vibes. Great Walls.'), path);
    assert.match(body, /<meta name="robots" content="noindex, follow">/, path);
  }
  const head = await get('/missing.js', { method: 'HEAD' });
  assert.equal(head.status, 404);
  assert.equal(await head.text(), '');
});

test('real assets still pass through untouched', async () => {
  const { get } = fixture();
  const response = await get('/assets/index-abc.js');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /javascript/);
  assert.equal(await response.text(), 'console.log(1)');
});

test('http and www requests redirect to the canonical https://bagabay.com URL', async () => {
  const { at } = fixture();
  const insecure = await at('http://bagabay.com/shop?sort=price');
  assert.equal(insecure.status, 301);
  assert.equal(insecure.headers.get('location'), 'https://bagabay.com/shop?sort=price');

  const www = await at('https://www.bagabay.com/products/foo');
  assert.equal(www.status, 301);
  assert.equal(www.headers.get('location'), 'https://bagabay.com/products/foo');

  const head = await at('http://bagabay.com/robots.txt', { method: 'HEAD' });
  assert.equal(head.status, 301);

  // POSTs keep their method and body: no redirect, so API calls cannot be broken.
  const post = await at('http://bagabay.com/shop', { method: 'POST' });
  assert.notEqual(post.status, 301);

  assert.equal(secureRedirectTarget(new URL('https://bagabay.com/'), 'GET'), null);
  assert.equal(secureRedirectTarget(new URL('http://localhost:5173/'), 'GET'), null);
  assert.equal(secureRedirectTarget(new URL('http://bagabay.com/'), 'POST'), null);
});

test('only built assets and display images reach storage, never source files or maps', async () => {
  const { get, env } = fixture();
  env.ASSETS.fetch = async () => new Response('unexpected private file');
  for (const path of ['/.env', '/.git/config', '/server.ts', '/worker/index.ts', '/src/main.tsx',
    '/assets/app.js.map', '/assets/%41dminCrmView-123.js', '/src/assets/private.json', '/wrangler.jsonc']) {
    assert.equal((await get(path)).status, 404, path);
  }
  assert.equal((await get('/assets/app.js', { method: 'POST' })).status, 405);
});

test('browser protections cover both static mockups and uploaded artwork before storage access', async () => {
  const { get, env } = fixture();
  let reads = 0;
  env.ASSETS.fetch = async () => { reads++; return new Response('image', { headers: { 'Content-Type': 'image/webp' } }); };
  env.ARTWORK_MEDIA = { get: async () => { reads++; return { size: 0, httpEtag: '"art"' }; } };
  const paths = ['/assets/mockups/sample.webp', '/assets/rooms/living.avif', '/src/assets/images/hero.jpg',
    '/uploads/artwork-0123456789abcdef0123456789abcdef.webp'];
  for (const path of paths) {
    for (const headers of [{}, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Dest': 'document' },
      { 'Sec-Fetch-Mode': 'navigate' }, { Referer: 'https://external.test/' }]) {
      assert.equal((await get(path, { headers })).status, 404, path);
    }
  }
  assert.equal(reads, 0);
  for (const path of paths) {
    const image = await get(path, { headers: { 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Dest': 'image' } });
    assert.equal(image.status, 200, path);
    assert.equal(image.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.match(image.headers.get('vary'), /Sec-Fetch-Dest/);
  }
  assert.equal(reads, paths.length);
});
