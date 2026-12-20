import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { syncCustomers, clearInterruptedFiles } from './customers.ts';
import { providerStage, syncTracking } from './tracking.ts';
import { normaliseSite } from '../src/data/site.ts';
import { createDashboardReader } from '../src/admin/dashboardReader.ts';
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

test('Qikink tracking requires the right order and never moves backwards or claims dispatch from a label',async t=>{
  const {env,add,read,track,item}=await trackingFixture();
  Object.assign(env,{QIKINK_LIVE_CLIENT_ID:'testclient',QIKINK_LIVE_CLIENT_SECRET:'placeholder'});
  const linked={qikinkOrderId:'700',qikinkSyncState:'synced_live',status:'synced_to_qikink',items:[{...item,fulfillmentProvider:'qikink'}]};
  const order=await add('100001',linked,false,'done');
  await add('100002',linked,true,'done');
  await add('100003',{...linked,items:[...linked.items,item]},false,'done');
  await add('100004',{...linked,status:'cancelled'},false,'done');
  let number='wrong',status='Delivered';
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    const u=new URL(url);calls.push([u.pathname,init.method||'GET',u.searchParams.get('id')]);
    if(u.pathname==='/api/token') return Response.json({Accesstoken:'mock-token'});
    return Response.json({success:true,data:[{order_id:700,number,status,shipping:{awb:'AWB7001',courier_provider_name:'Test Courier'}}]});
  });
  env.ORDER_TRACKING_PAUSED='true';
  await syncTracking(env);
  assert.equal(calls.length,0);
  env.ORDER_TRACKING_PAUSED='false';
  await syncTracking(env);
  assert.deepEqual(calls,[['/api/token','POST',null],['/api/order/list','GET','700']]);
  const held=await read(order.id);
  assert.equal(held.status,'synced_to_qikink');
  assert.ok(held.tracking.issue);
  assert.equal(held.shipment,undefined);
  number='testclient_'+order.orderNumber;
  for(const [remote,expected] of [['To be Printed','synced_to_qikink'],['Partially Printed','in_production'],
    ['Dispatch Ready','ready_to_dispatch'],['Manifested','ready_to_dispatch'],['In - Transit','shipped'],['Printed','shipped'],['In transit','shipped']]) {
    status=remote;
    await syncTracking(env);
    assert.equal((await read(order.id)).status,expected);
  }
  assert.equal((await read(order.id)).stageEvents.length,3);
  assert.equal((await read(order.id)).shipment.trackingNumber,'AWB7001');
  assert.equal((await track(order.id,'pause')).status,200);
  status='Delivered';
  await syncTracking(env);
  assert.equal((await read(order.id)).status,'shipped');
  assert.equal((await track(order.id,'resume')).status,200);
  await syncTracking(env);
  assert.equal((await read(order.id)).status,'delivered');
  const count=calls.length;
  await syncTracking(env);
  assert.equal(calls.length,count);
  assert.ok(providerStage('RTO Delivered','Shiprocket').issue);
});

test('manual supplier booking links exactly one verified Shiprocket shipment, without creating one',async t=>{
  const { env,add,read,track,staff }=await trackingFixture();
  Object.assign(env,{SHIPROCKET_API_EMAIL:'api@example.test',SHIPROCKET_API_PASSWORD:'fixture'});
  const order=await add('100001',{status:'in_production'});
  const show={id:500,channel_order_id:'wrong',customer_pincode:'560001',shipments:[{id:900}]};
  const parcel={order_id:500,shipment_id:900,awb_code:'ABCD7000',courier_name:'Test Express',current_status:'AWB Assigned'};
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    const path=new URL(url).pathname.replace('/v1/external/','');
    calls.push([path,init.method||'GET']);
    if(path==='auth/login') return Response.json({token:'test'});
    if(path==='orders/show/500') return Response.json({data:show});
    return Response.json({tracking_data:{track_status:1,shipment_track:[parcel]}});
  });
  assert.equal((await track(order.id,'manual',undefined,staff)).status,403);
  assert.equal((await track(order.id,'link','500')).status,409);
  assert.equal((await track(order.id,'manual')).status,200);
  assert.equal((await track(order.id,'manual')).status,409);
  assert.equal((await track(order.id,'link','500')).status,409);
  show.channel_order_id=order.orderNumber;
  show.customer_pincode='560002';
  assert.equal((await track(order.id,'link','500')).status,409);
  show.customer_pincode='560001';
  show.shipments.push({id:901});
  assert.equal((await track(order.id,'link','500')).status,409);
  show.shipments.pop();
  assert.equal((await track(order.id,'link','500')).status,200);
  assert.equal((await track(order.id,'link','500')).status,409);
  await syncTracking(env);
  const booked=await read(order.id);
  assert.equal(booked.status,'in_production');
  assert.equal(booked.shiprocket.shipmentId,'900');
  assert.equal(booked.shipment.trackingNumber,'ABCD7000');
  parcel.current_status='Picked Up';
  await syncTracking(env);
  assert.equal((await read(order.id)).status,'shipped');
  parcel.current_status='Delivered';
  parcel.shipment_id=901;
  assert.equal((await track(order.id,'refresh')).status,409);
  assert.equal((await read(order.id)).status,'shipped');
  parcel.shipment_id=900;
  parcel.awb_code='WRONGAWB';
  await syncTracking(env);
  assert.equal((await read(order.id)).status,'shipped');
  parcel.awb_code='ABCD7000';
  await syncTracking(env);
  assert.equal((await read(order.id)).status,'delivered');
  for (const [url,method] of calls) {
    if(url==='auth/login') assert.equal(method,'POST');
    else {
      assert.equal(method,'GET');
      assert.ok(['orders/show/500','courier/track/shipment/900'].includes(url));
    }
  }
});

test('CRM document permissions stay separate from the public storefront', async () => {
  const env = {
    DB: binding(),
    ASSETS: { fetch: async () => new Response('<html><head></head><body><div id="root"></div></body></html>') },
  };
  const page = path => worker.fetch(new Request('https://bagabay.com' + path), env);
  const admin = await page('/admin');
  assert.equal(admin.status, 200);
  assert.equal(admin.headers.get('Referrer-Policy'), 'same-origin');
  assert.equal(admin.headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=(), payment=()');
  assert.match(admin.headers.get('Cache-Control'), /no-store/);
  const shop = await page('/');
  assert.equal(shop.status, 200);
  assert.equal(shop.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(shop.headers.get('Permissions-Policy'), null);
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

async function trackingFixture() {
  const env = {
    DB: binding(), ADMIN_PASSWORD: 'owner-test-credential', ADMIN_STAFF_PASSWORD: 'staff-test-credential',
    API_RATE_LIMIT: { limit: async () => ({ success: true }) }, RAZORPAY_MODE: 'live',
  };
  const origin = 'https://bagabay.com';
  const call = (path, headers = {}, method = 'GET', body) => worker.fetch(new Request(origin + path, {
    method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  }), env);
  async function login(password) {
    const res = await call('/api/admin/login', {}, 'POST', { password });
    assert.equal(res.status, 200);
    return { Authorization: 'Bearer ' + (await res.json()).token, Cookie: res.headers.get('set-cookie').split(';')[0] };
  }
  const owner = await login(env.ADMIN_PASSWORD), staff = await login(env.ADMIN_STAFF_PASSWORD);
  const address = { firstName: 'Buyer', email: 'shopper@example.test', phone: '9876543210', zip: '560001', city: 'Bengaluru' };
  const item = { title: 'Test canvas', size: '20x30', quantity: 1, fulfillmentProvider: 'supplier' };
  async function add(id, overrides = {}, isTest = false, dispatch = 'ready') {
    const order = { id, orderNumber: 'BB2612' + id, totalInr: 2450, status: 'pending', paymentStatus: 'paid',
      createdAt: '2026-12-20T04:00:00Z', paymentProvider: 'razorpay', gateway: 'Prepaid', qikinkSyncState:'not_synced',
      items: [item], shippingAddress: address, ...overrides };
    await env.DB.prepare('INSERT INTO orders(id,order_number,request_key,request_hash,created_at,is_test,dispatch_state,payload) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, order.orderNumber, id, id, order.createdAt, Number(isTest), dispatch, JSON.stringify(order)).run();
    return order;
  }
  const read = async id => JSON.parse((await env.DB.prepare('SELECT payload FROM orders WHERE id=?').bind(id).first()).payload);
  const track = (id, action, orderId, user = owner) => call('/api/admin/orders/' + id + '/tracking', user, 'POST', { action, orderId });
  return { env, call, owner, staff, add, read, track, address, item };
}

test('CRM list keeps searchable fields, while street and PIN load for just the selected order', async () => {
  const { call, owner, staff, add, read, address } = await trackingFixture();
  const full = { ...address, lastName: 'Sample', address1: '18 Sample Lane', address2: 'Unit 31', zip: '123456' };
  const first = await add('100001', { shippingAddress: full });
  await add('100002', { shippingAddress: { ...full, address1: '99 Another Street', zip: '987654' } });
  const url = '/api/admin/orders/' + first.id + '/delivery';
  for (const user of [owner, staff]) {
    const text = await (await call('/api/admin/dashboard', user)).text();
    assert.ok(!text.includes(full.address1) && !text.includes(full.address2) && !text.includes('99 Another Street'));
    for (const order of JSON.parse(text).orders) {
      const a = order.shippingAddress;
      assert.equal(a.zip, '');
      assert.equal(a.city, address.city);
      assert.equal(a.email, address.email);
      assert.equal(a.phone, address.phone);
    }
    const detail = await call(url, user);
    assert.equal(detail.status, 200);
    assert.match(detail.headers.get('Cache-Control'), /no-store/);
    assert.deepEqual(await detail.json(), { orderId: first.id, address1: full.address1, address2: full.address2, zip: full.zip });
  }
  assert.equal((await call(url)).status, 401);
  assert.equal((await call('/api/admin/orders/unknown/delivery', owner)).status, 404);
  assert.deepEqual(await read(first.id), first);
});

test('unchanged authenticated dashboard has no body and fresh order, status and unread totals invalidate it', async () => {
  const { env, call, owner, add } = await trackingFixture();
  const path = '/api/admin/dashboard';
  const get = tag => call(path, tag ? { ...owner, 'If-None-Match': tag } : owner);
  const first = await get();
  const tag = first.headers.get('ETag');
  assert.ok(tag);
  assert.equal((await first.json()).metrics.unreadNotifications, 0);
  const same = await get(tag);
  assert.equal(same.status, 304);
  assert.equal(await same.text(), '');
  assert.equal(same.headers.get('ETag'), tag);
  for (const response of [first, same]) assert.match(response.headers.get('Cache-Control'), /no-store/);
  assert.equal((await call(path, { 'If-None-Match': tag })).status, 401);

  const order = await add('100001');
  const added = await get(tag);
  assert.equal(added.status, 200);
  assert.equal((await added.json()).orders[0].id, order.id);
  const orderTag = added.headers.get('ETag');
  assert.equal((await get(orderTag)).status, 304);
  await env.DB.prepare("UPDATE orders SET payload=json_set(payload,'$.status','in_production') WHERE id=?").bind(order.id).run();
  const changed = await get(orderTag);
  assert.equal((await changed.json()).orders[0].status, 'in_production');
  for (let i = 0; i < 32; i++) {
    await env.DB.prepare('INSERT INTO notifications(id, created_at, payload) VALUES (?,?,?)')
      .bind('event-' + i, order.createdAt, JSON.stringify({ id: 'event-' + i })).run();
  }
  const events = await get(changed.headers.get('ETag'));
  const data = await events.json();
  assert.equal(data.notifications.length, 30);
  assert.equal(data.metrics.unreadNotifications, 32);
  await call('/api/admin/notifications/read', owner, 'POST', {});
  assert.equal((await (await get(events.headers.get('ETag'))).json()).metrics.unreadNotifications, 0);
});

test('CRM refresh skips overlapping ticks, honours edits and discards a late result after closing', async () => {
  const pending = [], updates = [], states = [];
  const reader = createDashboardReader('fixture', {
    changed: data => updates.push(data), stale: value => states.push(value), expired: () => assert.fail('unexpected expiry'),
  }, (path, init) => new Promise(resolve => pending.push({ path, init, resolve })));
  const slow = reader.refresh(true);
  await reader.refresh(true);
  assert.equal(pending.length, 1);
  const manual = reader.refresh();
  assert.ok(pending[0].init.signal.aborted);
  assert.equal(pending[1].init.cache, 'no-store');
  pending[1].resolve(Response.json({ orders: ['updated'] }, { headers: { ETag: 'W/"new"' } }));
  await manual;
  pending[0].resolve(Response.json({ orders: ['old'] }));
  await slow;
  const unchanged = reader.refresh(true);
  assert.equal(pending[2].init.headers.get('If-None-Match'), 'W/"new"');
  pending[2].resolve(new Response(null, { status: 304 }));
  await unchanged;
  const closing = reader.refresh();
  reader.reset();
  assert.ok(pending[3].init.signal.aborted);
  pending[3].resolve(Response.json({ orders: ['closed'] }));
  await closing;
  const resumed = reader.refresh();
  assert.equal(pending[4].init.headers.has('If-None-Match'), false);
  pending[4].resolve(new Response(null, { status: 503 }));
  await resumed;
  assert.deepEqual(updates, [{ orders: ['updated'] }]);
  assert.deepEqual(states, [false, false, true]);
});

test('CRM reader retains the last good snapshot on a network error and honours session expiry', async () => {
  const { owner, call, add } = await trackingFixture();
  const states = [], snapshots = [];
  let expired = 0, offline = false;
  const reader = createDashboardReader(owner.Authorization.slice(7), {
    changed: snapshot => snapshots.push(snapshot), stale: value => states.push(value), expired: () => { expired++; },
  }, (path, init) => {
    if (offline) throw new Error('fixture offline');
    return call(path, { ...Object.fromEntries(init.headers), Cookie: owner.Cookie });
  });
  await reader.refresh();
  offline = true;
  await reader.refresh(true);
  offline = false;
  await reader.refresh(true);
  assert.equal(snapshots.length, 1);
  assert.deepEqual(states, [false, true, false]);
  await add('100003');
  await reader.refresh(true);
  assert.equal(snapshots.length, 2);
  assert.equal(snapshots[1].orders.length, 1);
  await call('/api/admin/logout', owner, 'POST');
  await reader.refresh(true);
  assert.equal(expired, 1);
  assert.equal(snapshots.length, 2);
});

test('D1 links paid live purchases once, preserves split contacts and rejects cross-customer notes', async () => {
  const { env, call, owner, staff, add, read, address } = await trackingFixture();
  await add('100001');
  await add('100002', { shippingAddress: { ...address, email: address.email.toUpperCase(), city: 'Mumbai' }, paidAt:'2026-12-21T00:00:00Z' });
  await add('100003', { shippingAddress: { ...address, phone: '9876543211' } });
  await add('100004', {}, true);
  await add('100005', { paymentStatus:'pending' });
  const before = await read('100001');
  await syncCustomers(env.DB);
  await syncCustomers(env.DB);
  const { customers } = await (await call('/api/admin/dashboard',owner)).json();
  assert.equal(customers.length, 2);
  const profile = customers.find(c => c.phone === address.phone);
  assert.deepEqual(profile.orderIds.sort(), ['100001','100002']);
  assert.equal(profile.totalSpentInr,4900);
  assert.equal(profile.city,'Mumbai');
  const path = '/api/admin/customers/' + profile.id;
  assert.equal((await call(path)).status,401);
  const note = { orderId:'100001',kind:'Damage',body:'Check corner of the frame' };
  assert.equal((await call(path+'/notes',owner,'POST',{...note,orderId:'100003'})).status,404);
  assert.equal((await call(path+'/notes',staff,'POST',note)).status,201);
  const history = await (await call(path,owner)).json();
  assert.equal(history.notes.length,1);
  assert.equal(history.notes[0].body,note.body);
  assert.deepEqual(await read('100001'),before);
});

test('R2 photo access requires the owner and a matching purchase, and cleanup leaves ready photos alone',async()=>{
  const { env, call, owner, staff, add, address } = await trackingFixture();
  const photos = new Map();
  env.ARTWORK_MEDIA = {
    put: async (key, bytes, opts) => {photos.set(key,{bytes,secret:opts.ssecKey});return {};},
    get: async (key, opts) => {
      const photo=photos.get(key);
      assert.equal(opts.ssecKey,photo.secret);
      return {body:new Response(photo.bytes).body};
    },
    delete: async key => {photos.delete(key);},
  };
  await add('100001');
  await add('100002',{shippingAddress:{...address,phone:'9876543211'}});
  const { customers } = await (await call('/api/admin/dashboard',owner)).json();
  const path = phone => '/api/admin/customers/'+customers.find(c=>c.phone===phone).id;
  const root=path(address.phone), files=root+'/files';
  const photo={orderId:'100001', dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='};
  assert.equal((await call(files,staff,'POST',photo)).status,403);
  assert.equal((await call(files,owner,'POST',{...photo,orderId:'100002'})).status,404);
  assert.equal((await call(files,owner,'POST',{...photo,dataUrl:'data:image/png;base64,SGVsbG8='})).status,400);
  const upload=await call(files,owner,'POST',photo);
  assert.equal(upload.status,201);
  const {id}=await upload.json();
  const key='private/customer-evidence/'+id;
  const {secret}=photos.get(key);
  assert.match(secret,/^[a-f0-9]{64}$/);
  assert.ok(!(await (await call(root,owner)).text()).includes(secret));
  assert.deepEqual((await (await call(root,staff)).json()).files,[]);
  assert.equal((await call(files+'/'+id,staff)).status,403);
  assert.equal((await call(path('9876543211')+'/files/'+id,owner)).status,404);
  const response=await call(files+'/'+id,owner);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  assert.equal((await response.json()).dataUrl,photo.dataUrl);
  await env.DB.prepare("UPDATE crm_customer_files SET created_at='2020-01-01'").run();
  await clearInterruptedFiles(env.DB,env.ARTWORK_MEDIA);
  assert.equal(photos.size,1);
  assert.equal((await call(files+'/'+id,owner,'DELETE')).status,200);
  assert.equal(photos.size,0);
});

test('public tracking checks contact, hides test orders and returns no internal history fields',async()=>{
  const { call, owner, add, address }=await trackingFixture();
  const o=await add('100001'), sample=await add('100002',{},true);
  const lookup=(orderNumber,contact)=>call('/api/orders/lookup',{},'POST',{orderNumber,contact});
  assert.equal((await lookup(o.orderNumber,'wrong@example.test')).status,404);
  assert.equal((await lookup(sample.orderNumber,address.phone)).status,404);
  for(const status of ['in_production','ready_to_dispatch','ready_to_dispatch','shipped','delivered']) {
    assert.equal((await call('/api/admin/orders/'+o.id+'/status',owner,'PATCH',{status})).status,200);
    const r=await lookup(o.orderNumber,address.email);
    assert.equal((await r.json()).status,status);
  }
  const res=await lookup(o.orderNumber,address.phone);
  assert.match(res.headers.get('cache-control'),/no-store/);
  const result=await res.json();
  assert.deepEqual(result.stageEvents.map(x=>x.status),['in_production','ready_to_dispatch','shipped','delivered']);
  assert.doesNotMatch(JSON.stringify(result),/shopper|9876543210|source|shippingAddress|qikinkOrderId|finance/i);
});

test('saved site content and default contact use the .com support address',()=>{
  const site=normaliseSite({contact:{email:'hello@bagabay.in'},faqs:[{question:'Help?',answer:'Email hello@bagabay.in'}]});
  assert.equal(normaliseSite({}).contact.email,'hello@bagabay.com');
  assert.equal(site.contact.email,'hello@bagabay.com');
  assert.equal(site.faqs[0].answer,'Email hello@bagabay.com');
});
