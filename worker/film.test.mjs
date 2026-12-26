import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { FILM_FILES } from './filmFiles.ts';
import worker from './index.ts';

// The smallest of the real films.
const [FILE, SIZE] = Object.entries(FILM_FILES).sort((a, b) => a[1] - b[1])[0], bytes = new Uint8Array(readFileSync('public/assets/film/' + FILE)), NAME = '/assets/film/' + FILE;
const shell = '<!doctype html><html><body><div id="root"></div></body></html>';
function fixture() {
  const asked = [], open = new Set();
  // Like Cloudflare's file server: always the whole file, in small chunks and without saying how long it is, and the page of the shop for anything it does not have.
  const env = { ASSETS: { fetch: async (request) => {
    asked.push([request.method, request.headers.get('Range')]);
    if (new URL(request.url).pathname !== NAME) return new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (request.headers.get('If-None-Match') === '"film"') return new Response(null, { status: 304, headers: { ETag: '"film"' } });
    let at = 0; const id = {}; open.add(id);
    const body = new ReadableStream({ type: 'bytes', pull(c) { if (at >= SIZE) { open.delete(id); c.close(); c.byobRequest?.respond(0); return; } c.enqueue(bytes.slice(at, at += 30_011)); }, cancel() { open.delete(id); } });
    return new Response(body, { headers: { 'Content-Type': 'video/mp4', ETag: '"film"', 'Cache-Control': 'public, max-age=0, must-revalidate' } });
  } } };          // no database here: the film must never need one
  const get = (headers = {}, method = 'GET', path = NAME) => worker.fetch(new Request('https://bagabay.com' + path, { method, headers }), env);
  return { asked, open, get };
}
const equal = async (response, from, to) => assert.ok(Buffer.from(await response.arrayBuffer()).equals(Buffer.from(bytes.subarray(from, to))), 'the right bytes, ' + from + ' to ' + to);

test('the list has every film with its exact length', () => {
  assert.deepEqual(FILM_FILES, Object.fromEntries(readdirSync('public/assets/film').filter(name => name.endsWith('.mp4')).map(name => [name, statSync('public/assets/film/' + name).size])));
});

test('the film is sent whole, says that it can be sent in parts, and is kept for a year', async () => {
  const { get } = fixture(), answer = await get();
  assert.equal(answer.status, 200);
  assert.deepEqual(['content-type', 'accept-ranges', 'content-length', 'etag', 'cache-control', 'cross-origin-resource-policy', 'x-content-type-options'].map(name => answer.headers.get(name)),
    ['video/mp4', 'bytes', String(SIZE), '"film"', 'public, max-age=31536000, immutable', 'same-origin', 'nosniff']);
  await equal(answer, 0, SIZE);
});

test('every part a browser can ask for is exactly that part', async () => {
  const { get, asked } = fixture(), end = SIZE - 1;
  for (const [range, first, last] of [
    ['bytes=0-1', 0, 1],                                 // the first question of an iPhone
    ['bytes=0-', 0, end], ['bytes=0-' + end, 0, end],    // the first question of Chrome, and of an iPhone after that
    ['bytes=262143-262144', 262143, 262144], ['bytes=262144-524287', 262144, 524287], ['bytes=700001-', 700001, end],
    [`bytes=${end}-`, end, end], ['bytes=1000000-99999999', 1000000, end], ['bytes=-1000', SIZE - 1000, end], ['bytes=-99999999', 0, end],
  ]) {
    const part = await get({ Range: range });
    assert.equal(part.status, 206, range);
    assert.equal(part.headers.get('content-range'), `bytes ${first}-${last}/${SIZE}`, range);
    assert.equal(part.headers.get('content-length'), String(last - first + 1), range);
    await equal(part, first, last + 1);
  }
  assert.ok(asked.every(([method, range]) => method === 'GET' && range === null), 'the file server is asked for the whole file, never for a part it cannot cut');
});

test('questions that make no single part get the whole film, and a part behind the end gets none', async () => {
  const { get } = fixture();
  for (const headers of [{ Range: 'bytes=0-1,5-9' }, { Range: 'bytes=9-2' }, { Range: 'bytes=-' }, { Range: 'seconds=1-2' }, { Range: 'bytes=0-1', 'If-Range': '"older film"' }]) {
    const answer = await get(headers); assert.equal(answer.status, 200, JSON.stringify(headers)); assert.equal(answer.headers.get('content-range'), null); await equal(answer, 0, SIZE);
  }
  assert.equal((await get({ Range: 'bytes=0-1', 'If-Range': '"film"' })).status, 206);
  for (const range of [`bytes=${SIZE}-`, 'bytes=-0']) { const answer = await get({ Range: range }); assert.equal(answer.status, 416, range); assert.equal(answer.headers.get('content-range'), 'bytes */' + SIZE); assert.equal(await answer.text(), ''); }
});

test('asking without wanting the film costs nothing', async () => {
  const { get, open } = fixture(), head = await get({}, 'HEAD');
  assert.deepEqual([head.status, head.headers.get('content-length'), await head.text()], [200, String(SIZE), '']);
  const known = await get({ 'If-None-Match': '"film"' }); assert.deepEqual([known.status, known.headers.get('etag'), await known.text()], [304, '"film"', '']);
  // Someone scrolls on in the middle of a part: the rest is no longer read.
  const part = await get({ Range: 'bytes=300000-' }), reader = part.body.getReader(); await reader.read(); await reader.cancel();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(open.size, 0, 'no film is left open');
});

test('only films of the shop, and only on the shop', async () => {
  const { get } = fixture();
  for (const path of ['/assets/film/missing.mp4', '/assets/film/villa.mov', '/assets/film/deeper/villa-1-wide.mp4', '/assets/villa-1-wide.mp4', '/assets/film/.mp4']) assert.equal((await get({}, 'GET', path)).status, 404, path);
  for (const site of ['cross-site', 'same-site']) assert.equal((await get({ 'Sec-Fetch-Site': site })).status, 404, site);
  assert.equal((await get({ 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Dest': 'video', Range: 'bytes=0-' })).status, 206);
  assert.equal((await get({}, 'POST')).status, 405);
});
