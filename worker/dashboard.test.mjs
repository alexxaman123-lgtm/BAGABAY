import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from './index.ts';

const binding = () => {
  const db = new DatabaseSync(':memory:');
  const lazy = (sql, values) => ({ bind: (...next) => lazy(sql, next), first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }) });
  return { prepare: sql => lazy(sql, []), batch: async list => { const out = []; for (const s of list) out.push(await s.run()); return out; } };
};

test('the dashboard lists unfinished checkouts without naming the shopper, and only for a signed-in admin', async () => {
  const env = { DB: binding(), ADMIN_PASSWORD: 'fixture-password-1', API_RATE_LIMIT: { limit: async () => ({ success: true }) } };
  const call = (path, init) => worker.fetch(new Request('https://bagabay.com' + path, init), env);
  assert.equal((await call('/api/admin/dashboard')).status, 401);
  const login = await call('/api/admin/login', { method: 'POST', headers: { Origin: 'https://bagabay.com', 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'fixture-password-1' }) });
  const { token } = await login.json();
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const draft = { orderNumber: 'BB9', totalInr: 1499, items: [{ title: 'One', size: '16x20', quantity: 1, imageUrl: '/a.webp', sku: 'x' }], shippingAddress: { firstName: 'Private', email: 'private@example.com' } };
  for (const [id, state] of [['a', 'pending'], ['b', 'review'], ['c', 'paid']]) await env.DB.prepare('INSERT INTO payment_checkouts (id,request_key,request_hash,mode,key_id,state,order_payload,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(id, id, id, 'live', 'k', state, JSON.stringify(draft), '2026-12-17T00:00:0' + id.charCodeAt(0) % 10 + 'Z').run();
  const response = await call('/api/admin/dashboard', { headers: { Cookie: cookie, Authorization: 'Bearer ' + token } }), text = await response.text(), { openPayments } = JSON.parse(text);
  assert.equal(response.status, 200);
  assert.deepEqual(openPayments.map(p => p.state).sort(), ['pending', 'review']);
  assert.deepEqual(Object.keys(openPayments[0].items[0]), ['title', 'size', 'quantity', 'imageUrl']);
  assert.ok(!/private/i.test(text), 'no shopper details');
});

test('CRM reads require both credentials and a current role, including after logout and rotation', async () => {
  const origin = 'https://bagabay.com';
  const env = {
    DB: binding(), ADMIN_PASSWORD: 'owner-test-credential', ADMIN_STAFF_PASSWORD: 'staff-test-credential',
    API_RATE_LIMIT: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async () => new Response('private bundle', { headers: { 'Cache-Control': 'public', 'Access-Control-Allow-Origin': '*' } }) },
  };
  const call = (path, headers = {}, method = 'GET') => worker.fetch(new Request(origin + path, { method, headers }), env);
  const signIn = async password => {
    const res = await worker.fetch(new Request(origin + '/api/admin/login', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
    }), env);
    assert.equal(res.status, 200);
    const set = res.headers.get('set-cookie');
    for (const part of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(set.includes(part));
    const data = await res.json();
    assert.ok(!JSON.stringify(data).includes(set.split(';')[0].split('=')[1]));
    return { Cookie: set.split(';')[0], Authorization: 'Bearer ' + data.token, Origin: origin };
  };
  const desk = '/api/admin/dashboard', bundle = '/assets/AdminCrmView-123.js';
  const owner = await signIn(env.ADMIN_PASSWORD), staff = await signIn(env.ADMIN_STAFF_PASSWORD);
  for (const headers of [{ Cookie: owner.Cookie }, { Authorization: owner.Authorization }, { ...staff, Cookie: owner.Cookie }]) {
    assert.equal((await call(desk, headers)).status, 401);
  }
  assert.equal((await call(desk, { ...owner, 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await call('/api/admin/logout', { ...owner, Origin: 'https://other.test' }, 'POST')).status, 403);
  assert.equal((await call(desk, owner)).status, 200);
  assert.equal((await call(bundle)).status, 404);
  const crm = await call(bundle, { Cookie: owner.Cookie });
  assert.equal(crm.status, 200);
  assert.match(crm.headers.get('cache-control'), /no-store/);
  assert.equal(crm.headers.get('access-control-allow-origin'), null);
  const out = await call('/api/admin/logout', owner, 'POST');
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await call(desk, owner)).status, 401);
  assert.equal((await call(bundle, owner)).status, 404);
  assert.equal((await call(desk, staff)).status, 200);
  env.ADMIN_STAFF_PASSWORD = 'different-test-credential';
  assert.equal((await call(desk, staff)).status, 401);
  const rotated = await signIn(env.ADMIN_STAFF_PASSWORD);
  await env.DB.prepare("UPDATE admin_sessions SET role = 'owner'").run();
  assert.equal((await call(desk, rotated)).status, 401);
  const fresh = await signIn(env.ADMIN_PASSWORD);
  await env.DB.prepare('UPDATE admin_sessions SET expires_at = 0').run();
  assert.equal((await call(desk, fresh)).status, 401);
});

test('admin sign-in rejects alternate hosts and missing origins before opening the database', async () => {
  const signIn = (url, headers = {}) => worker.fetch(new Request(url + '/api/admin/login', { method: 'POST', headers }), {});
  assert.equal((await signIn('https://other.test')).status, 404);
  assert.equal((await signIn('http://bagabay.com')).status, 404);
  assert.equal((await signIn('https://bagabay.com')).status, 403);
});
