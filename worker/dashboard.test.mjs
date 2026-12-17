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
  const { token } = await (await call('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'fixture-password-1' }) })).json();
  const draft = { orderNumber: 'BB9', totalInr: 1499, items: [{ title: 'One', size: '16x20', quantity: 1, imageUrl: '/a.webp', sku: 'x' }], shippingAddress: { firstName: 'Private', email: 'private@example.com' } };
  for (const [id, state] of [['a', 'pending'], ['b', 'review'], ['c', 'paid']]) await env.DB.prepare('INSERT INTO payment_checkouts (id,request_key,request_hash,mode,key_id,state,order_payload,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(id, id, id, 'live', 'k', state, JSON.stringify(draft), '2026-12-17T00:00:0' + id.charCodeAt(0) % 10 + 'Z').run();
  const response = await call('/api/admin/dashboard', { headers: { Authorization: 'Bearer ' + token } }), text = await response.text(), { openPayments } = JSON.parse(text);
  assert.equal(response.status, 200);
  assert.deepEqual(openPayments.map(p => p.state).sort(), ['pending', 'review']);
  assert.deepEqual(Object.keys(openPayments[0].items[0]), ['title', 'size', 'quantity', 'imageUrl']);
  assert.ok(!/private/i.test(text), 'no shopper details');
});
