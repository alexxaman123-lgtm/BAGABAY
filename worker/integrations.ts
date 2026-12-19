import type { Integrations, ShippingSetup } from '../src/types/integrations';
import type { Order } from '../src/types/commerce';
import { readOrder, type StoredOrder } from './database';
import { ApiError, json, readBody } from './http';
import { publicAnalytics, type OperationsEnv } from './operations';
import type { Actor } from './store';

export interface IntegrationEnv extends OperationsEnv {
  SHIPROCKET_API_EMAIL?: string;
  SHIPROCKET_API_PASSWORD?: string;
  RAZORPAY_MODE?: string;
  CHECKOUT_ENABLED?: string;
}
type Settings = Omit<Integrations, 'credentials' | 'editable'>;
const configured = (env: IntegrationEnv) => Boolean(env.SHIPROCKET_API_EMAIL?.trim() && env.SHIPROCKET_API_PASSWORD);
const dimensions = ['length','breadth','height','weight'] as const;
const empty: ShippingSetup = { enabled:false, since:null, pickup:'', length:0, breadth:0, height:0, weight:0 };

async function read(env: IntegrationEnv): Promise<Settings> {
  const row = await env.DB.prepare('SELECT payload FROM crm_integrations WHERE id = 1').first<{payload: string}>();
  if (row) return JSON.parse(row.payload);
  const { meta, ga4 } = publicAnalytics(env);
  return { pixel:meta || '', metaEnabled:!!meta, ga4:ga4 || '', gaEnabled:!!ga4, shipping:empty };
}
export async function analyticsConfig(env: IntegrationEnv) {
  // The public endpoint can run before the first migration on a new store.
  if (!env.DB || !(await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='crm_integrations'").first())) return publicAnalytics(env);
  const s = await read(env);
  return publicAnalytics({ DB:env.DB, META_PIXEL_ID:s.metaEnabled ? s.pixel : '', GA4_MEASUREMENT_ID:s.gaEnabled ? s.ga4 : '' });
}
export const shiprocketRoot = 'https://apiv2.shiprocket.in/v1/external/';
async function post(path: string, body: object, token?: string) {
  const res = await fetch(shiprocketRoot + path, { method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
    headers: { 'Content-Type':'application/json', ...(token ? { Authorization:'Bearer ' + token } : {}) }, body:JSON.stringify(body) });
  if (!res.ok) throw new Error('Provider request rejected');
  return await res.json() as { token?:string; order_id?:number; shipment_id?:number };
}
export async function authenticate(env: IntegrationEnv) {
  if (!configured(env)) throw new ApiError(409,'Configure both Shiprocket API secrets in Cloudflare first.');
  try {
    const { token } = await post('auth/login', { email:env.SHIPROCKET_API_EMAIL!.trim(), password:env.SHIPROCKET_API_PASSWORD });
    if (typeof token === 'string' && token.length) return token;
  } catch { /* Never return provider responses or credentials. */ }
  throw new ApiError(502,'Could not sign in to Shiprocket. Check the API user and try again.');
}

export async function integrationApi(request: Request, env: IntegrationEnv, actor: Actor) {
  const current = await read(env);
  const show = (s: Settings) => json({ ...s, credentials:configured(env), editable:actor.role === 'owner' });
  if (request.method === 'GET') return show(current);
  if (actor.role !== 'owner') throw new ApiError(403,'Only the owner can manage integrations.');
  if (request.method === 'POST') {
    await authenticate(env);
    return json({ message:'Shiprocket accepted the API credentials. No order was sent.' });
  }
  if (request.method !== 'PUT') throw new ApiError(405,'Unsupported method.');
  const body = await readBody<Settings>(request,4096);
  const pixel = typeof body.pixel === 'string' ? body.pixel.trim() : '';
  const ga4 = typeof body.ga4 === 'string' ? body.ga4.trim().toUpperCase() : '';
  if (typeof body.metaEnabled !== 'boolean' || typeof body.gaEnabled !== 'boolean' ||
      ((pixel || body.metaEnabled) && !/^\d{5,25}$/.test(pixel)) ||
      ((ga4 || body.gaEnabled) && !/^G-[A-Z0-9]{5,20}$/.test(ga4))) throw new ApiError(400,'Check the Pixel and GA4 IDs, or switch off unused services.');
  const input = body.shipping;
  if (!input || typeof input.enabled !== 'boolean' || typeof input.pickup !== 'string'
    || input.pickup.length > 80 || /[\x00-\x1f]/.test(input.pickup)
    || dimensions.some(k => !Number.isFinite(input[k]) || input[k] < 0 || input[k] > 999))
    throw new ApiError(400,'Check the pickup name and parcel measurements.');
  const shipping: ShippingSetup = { pickup:input.pickup.trim(), length:input.length, breadth:input.breadth, height:input.height, weight:input.weight,
    enabled:input.enabled, since:input.enabled ? current.shipping.since || new Date().toISOString() : null };
  if (shipping.enabled) {
    if (env.RAZORPAY_MODE !== 'live' || env.CHECKOUT_ENABLED !== 'true') throw new ApiError(409,'Shipping requires live checkout.');
    if (!shipping.pickup || dimensions.some(k => shipping[k] <= (k === 'weight' ? 0 : .5))) throw new ApiError(400,'Enter the exact pickup name, dimensions over 0.5 cm and packed weight.');
    if (JSON.stringify(current.shipping) !== JSON.stringify(shipping)) await authenticate(env);
  }
  const next = { pixel, ga4, metaEnabled:body.metaEnabled, gaEnabled:body.gaEnabled, shipping };
  await env.DB.batch([
    env.DB.prepare('INSERT INTO crm_integrations (id,payload) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').bind(JSON.stringify(next)),
    env.DB.prepare("INSERT INTO change_log(at,actor,kind,ref,summary) VALUES (?,?,'integrations','crm',?)")
      .bind(new Date().toISOString(),actor.name,'Updated integrations. Shiprocket automation is ' + (shipping.enabled ? 'on' : 'off') + '.'),
  ]);
  return show(next);
}

export function shippingPayload(o: Order, s: ShippingSetup) {
  const a = o.shippingAddress;
  return {
    order_id:o.orderNumber, order_date:new Date(Date.parse(o.createdAt)+19800000).toISOString().slice(0,16).replace('T',' '),
    pickup_location:s.pickup, billing_customer_name:a.firstName, billing_last_name:a.lastName,
    billing_address:a.address1, billing_address_2:a.address2, billing_city:a.city, billing_pincode:a.zip,
    billing_state:a.province, billing_country:'India', billing_email:a.email, billing_phone:a.phone.replace(/\D/g,'').slice(-10),
    shipping_is_billing:true, order_items:o.items.map(i => ({ name:i.title, sku:i.internalSku || i.sku || i.productId+'-'+i.size, units:i.quantity, selling_price:i.unitPriceInr, discount:i.discountInr || 0 })),
    payment_method:'Prepaid', shipping_charges:o.shippingInr, total_discount:o.discountInr,
    sub_total:o.subtotalInr-o.discountInr, length:s.length, breadth:s.breadth, height:s.height, weight:s.weight,
  };
}

/** Only verified, supplier-only parcels. A durable claim prevents duplicate orders, even on overlapping cron runs. */
export async function syncShipping(env: IntegrationEnv) {
  if (!configured(env) || env.RAZORPAY_MODE !== 'live' || env.CHECKOUT_ENABLED !== 'true') return;
  const s = (await read(env)).shipping;
  if (!s.enabled || !s.since) return;
  const db = env.DB, cutoff = new Date(Date.now()-6*3600000).toISOString();
  // Recover an interrupted request into manual review. It may already exist at Shiprocket.
  await db.prepare(`UPDATE orders SET dispatch_state='review', payload=json_set(payload,'$.shiprocket.state','review')
    WHERE dispatch_state='sending' AND json_extract(payload,'$.shiprocket.state')='sending'
    AND json_extract(payload,'$.shiprocket.at') < ?`).bind(new Date(Date.now()-30*60000).toISOString()).run();
  const rows = await db.prepare(`SELECT o.* FROM orders o JOIN payment_checkouts p ON p.id=o.id
    WHERE o.is_test=0 AND o.dispatch_state='ready' AND p.mode='live' AND p.state='paid'
    AND p.payment_id=json_extract(o.payload,'$.razorpayPaymentId') AND p.razorpay_order_id=json_extract(o.payload,'$.razorpayOrderId')
    AND json_extract(o.payload,'$.status') IN ('pending','in_production')
    AND json_extract(o.payload,'$.paymentProvider')='razorpay' AND json_extract(o.payload,'$.paymentStatus')='paid'
    AND json_extract(o.payload,'$.paidAt') BETWEEN ? AND ? AND o.created_at >= ?
    AND json_extract(o.payload,'$.qikinkSyncState')='not_synced' AND json_extract(o.payload,'$.shipment') IS NULL
    AND json_extract(o.payload,'$.shiprocket') IS NULL AND COALESCE(json_extract(o.payload,'$.finance.refundInr'),0)=0
    AND json_array_length(o.payload,'$.items')>0 AND NOT EXISTS
    (SELECT 1 FROM json_each(o.payload,'$.items') i WHERE COALESCE(json_extract(i.value,'$.fulfillmentProvider'),'')!='supplier')
    ORDER BY o.created_at LIMIT 10`).bind(s.since,cutoff,s.since).all<StoredOrder>();
  if (!rows.results.length) return;
  const token = await authenticate(env);
  for (const row of rows.results) {
    const order = readOrder(row), at = new Date().toISOString();
    if (!order.razorpayPaymentId || !order.razorpayOrderId || order.gateway !== 'Prepaid') continue;
    const claim = await db.prepare(`UPDATE orders SET dispatch_state='sending', payload=json_set(payload,'$.shiprocket',json(?))
      WHERE id=? AND is_test=0 AND dispatch_state='ready' AND payload=?
      AND (SELECT json_extract(payload,'$.shipping.since') FROM crm_integrations WHERE id=1)=?`)
      .bind(JSON.stringify({state:'sending',at}),order.id,row.payload,s.since).run();
    if (claim.meta.changes !== 1) continue;
    let result: NonNullable<Order['shiprocket']>;
    try {
      const r = await post('orders/create/adhoc', shippingPayload(order,s),token);
      if (!/^\d+$/.test(String(r.order_id)) || !/^\d+$/.test(String(r.shipment_id)) || !Number(r.order_id) || !Number(r.shipment_id)) throw new Error('Missing reference');
      result = {state:'created',at,orderId:String(r.order_id),shipmentId:String(r.shipment_id)};
    } catch {
      result = {state:'review',at,message:'Check the order number in Shiprocket before doing anything else. Automatic retries are paused.'};
    }
    const ok = result.state === 'created', id = 'shipping-' + order.id;
    const notice = { id, type:'shipping', orderId:order.id, orderNumber:order.orderNumber, createdAt:at, read:false,
      title:'Shiprocket · #' + order.orderNumber, message:ok ? 'Shipping order created. Arrange pickup when the parcel is ready.' : result.message };
    await db.batch([
      db.prepare("UPDATE orders SET dispatch_state=?,payload=json_set(payload,'$.shiprocket',json(?)) WHERE id=? AND dispatch_state='sending'")
        .bind(ok ? 'done' : 'review',JSON.stringify(result),order.id),
      db.prepare('INSERT OR IGNORE INTO notifications(id,created_at,payload) VALUES (?,?,?)').bind(id,at,JSON.stringify(notice)),
    ]);
  }
}
