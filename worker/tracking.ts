import { fetchQikinkAccessToken, getQikinkBaseUrl, getQikinkCredentials } from '../server/qikink';
import type { Order, OrderStatus } from '../src/types/commerce';
import { readOrder, type StoredOrder } from './database';
import { ApiError, json, readBody } from './http';
import { authenticate, shiprocketRoot, type IntegrationEnv } from './integrations';
import type { Actor } from './store';

interface TrackingEnv extends IntegrationEnv {
  QIKINK_LIVE_CLIENT_ID?: string;
  QIKINK_LIVE_CLIENT_SECRET?: string;
  ORDER_TRACKING_PAUSED?: string;
}
type Changes = { status?: OrderStatus; shipment?: Order['shipment']; issue?: string };
const phases: OrderStatus[] = ['pending','synced_to_qikink','in_production','ready_to_dispatch','shipped','delivered'];
const supplierOnly = (o: Order) => o.items.length > 0 && o.items.every(i => i.fulfillmentProvider === 'supplier');
const eligible = (o: Order) => !o.isTest && o.paymentProvider === 'razorpay' && o.paymentStatus === 'paid'
  && o.gateway === 'Prepaid' && o.status !== 'cancelled' && o.status !== 'delivered';
const numericId = (value: unknown) => (/^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : '');
function provider(o: Order) {
  if (supplierOnly(o) && o.shiprocket?.state === 'created' && numericId(o.shiprocket.shipmentId) && numericId(o.shiprocket.orderId)) return 'Shiprocket';
  if (o.items.length && o.items.every(i=>i.fulfillmentProvider !== 'supplier') && o.qikinkSyncState === 'synced_live' && numericId(o.qikinkOrderId)) return 'Qikink';
  return null;
}
const mismatch = () => new ApiError(409,'The provider reference does not match a single shipment for this order. Check it manually.');

// An AWB or label is not a carrier scan. Unrecognised, return and exception
// statuses must never advance the customer timeline or initiate a new order.
export function providerStage(value: unknown, source: 'Qikink'|'Shiprocket'): Changes {
  const status = String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g,' ');
  if (status === 'delivered') return {status:'delivered'};
  if (['picked up','in transit','out for delivery','shipped'].includes(status)) return {status:'shipped'};
  if (source === 'Qikink') {
    if (['printed','dispatch ready','manifested'].includes(status)) return {status:'ready_to_dispatch'};
    if (['printing','in production','partially printed'].includes(status)) return {status:'in_production'};
    if (['live','to be printed','partitally picklisted','partially picklisted'].includes(status)) return {status:'synced_to_qikink'};
  } else if (['awb assigned','label generated','pickup scheduled','pickup generated','manifest generated','new','ready to ship'].includes(status)) {
    return {};
  }
  return {issue:'Review the provider status before updating the customer.'};
}
function parcel(awb: unknown, carrier: unknown, fallback: string): Order['shipment'] {
  const trackingNumber = String(awb ?? '').trim();
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(trackingNumber)) return;
  return {trackingNumber, carrier: typeof carrier === 'string' && /^[\p{L}\d ._&()-]{1,70}$/u.test(carrier.trim()) ? carrier.trim() : fallback};
}
type Dict = Record<string,unknown>;
function dict(value: unknown): Dict {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Dict : {};
}
async function readProvider(url: string, headers: Record<string,string>) {
  const response = await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw new ApiError(502,'Provider tracking is unavailable. Try again later.');
  return dict(await response.json());
}
async function fromQikink(env: TrackingEnv, order: Order): Promise<Changes> {
  const { clientId } = getQikinkCredentials('live',env);
  const query = new URLSearchParams({ id: order.qikinkOrderId!, params:'order_id,number,status,shipping' });
  const result = await readProvider(getQikinkBaseUrl('live')+'/api/order/list?'+query, {
    ClientId:clientId, Accesstoken:await fetchQikinkAccessToken('live',env),
  });
  if (result.success !== true || !Array.isArray(result.data) || result.data.length !== 1) throw mismatch();
  const row = dict(result.data[0]);
  const ref = order.orderNumber.replace(/[^A-Za-z0-9_-]/g,'').slice(0,15);
  if (numericId(row.order_id) !== order.qikinkOrderId || (row.number !== ref && row.number !== clientId+'_'+ref)) throw mismatch();
  const shipping = dict(row.shipping);
  return { ...providerStage(row.status,'Qikink'), shipment:parcel(shipping.awb,shipping.courier_provider_name,'Qikink') };
}
async function fromShiprocket(order: Order, token: string): Promise<Changes> {
  const sr = order.shiprocket!;
  const result = await readProvider(shiprocketRoot+'courier/track/shipment/'+sr.shipmentId, {Authorization:'Bearer '+token});
  const tracking = dict(result.tracking_data);
  if (Number(tracking.track_status) !== 1 || !Array.isArray(tracking.shipment_track) || tracking.shipment_track.length !== 1) throw mismatch();
  const item = dict(tracking.shipment_track[0]);
  if (numericId(item.order_id) !== sr.orderId || numericId(item.shipment_id) !== sr.shipmentId) throw mismatch();
  return { ...providerStage(item.current_status,'Shiprocket'), shipment:parcel(item.awb_code,item.courier_name,'Shiprocket') };
}

async function save(env: TrackingEnv, row: StoredOrder, order: Order, linked = false) {
  const written = await env.DB.prepare(`UPDATE orders SET payload=?, dispatch_state=CASE WHEN ?=1 THEN 'done' ELSE dispatch_state END
    WHERE id=? AND payload=? AND dispatch_state!='sending' AND is_test=0`)
    .bind(JSON.stringify(order),Number(linked),order.id,row.payload).run();
  if (!written.meta.changes) throw new ApiError(409,'Order changed. Refresh and check again.');
}
export function withStage(order: Order, status: OrderStatus, source: string, at: string): Order {
  if (order.status === status) return order;
  return {...order, status, stageEvents:[...(order.stageEvents ?? []),{status,source,at}].slice(-40)};
}
async function refresh(env: TrackingEnv, row: StoredOrder, getToken: () => Promise<string>) {
  const order = readOrder(row), source = provider(order);
  if (!source || !eligible(order) || row.dispatch_state === 'sending' || env.RAZORPAY_MODE !== 'live' || env.ORDER_TRACKING_PAUSED === 'true') {
    throw new ApiError(409,'Tracking is paused or there is no eligible linked parcel.');
  }
  const at = new Date().toISOString();
  let changes: Changes;
  try {
    changes = source === 'Qikink' ? await fromQikink(env,order) : await fromShiprocket(order,await getToken());
  } catch {
    changes = {issue:'Tracking could not be verified. Check the linked order in '+source+'.'};
  }
  if (order.shipment?.trackingNumber && changes.shipment && changes.shipment.trackingNumber !== order.shipment.trackingNumber) {
    changes = {issue:'The provider reported a different AWB. Check the parcel before replacing it.'};
  }
  const status = changes.status && phases.indexOf(changes.status) > phases.indexOf(order.status) ? changes.status : order.status;
  const updated = withStage(order,status,source,at);
  await save(env,row,{...updated,shipment:changes.issue ? order.shipment : changes.shipment ?? order.shipment,
    tracking:{source, checkedAt:at, paused:order.tracking?.paused, issue:changes.issue}});
  return changes.issue;
}

export async function trackingAction(request: Request, env: TrackingEnv, row: StoredOrder, actor: Actor) {
  const order = readOrder(row);
  if (!eligible(order) || env.RAZORPAY_MODE !== 'live' || row.dispatch_state === 'sending') throw new ApiError(409,'This order cannot be linked.');
  const {action, orderId} = await readBody<{action?:string;orderId?:string}>(request);
  if (action === 'refresh') {
    const issue = await refresh(env,row,()=>authenticate(env));
    return json({message:issue || 'Tracking checked.'},issue ? 409 : 200);
  }
  if (actor.role !== 'owner') throw new ApiError(403,'Only the owner can change a shipping connection.');
  const at = new Date().toISOString();
  if (action === 'pause' || action === 'resume') {
    await save(env,row,{...order,tracking:{...order.tracking,source:'Manual',checkedAt:at,paused:action==='pause'}});
    return json({message:action==='pause'?'Automatic tracking paused.':'Automatic tracking resumed.'});
  }
  if (!supplierOnly(order) || order.qikinkOrderId || order.shiprocket?.state==='created') throw mismatch();
  if (action === 'manual' && !order.shiprocket && row.dispatch_state==='ready') {
    await save(env,row,{...order,shiprocket:{state:'manual',at,message:'Manual booking reserved. Automatic shipment creation is blocked.'}});
    return json({message:'Reserved. Use '+order.orderNumber+' as your Shiprocket channel order number.'});
  }
  if (action !== 'link' || typeof orderId !== 'string' || !numericId(orderId) || !['manual','review'].includes(order.shiprocket?.state || '')) throw mismatch();
  const result = await readProvider(shiprocketRoot+'orders/show/'+numericId(orderId),{Authorization:'Bearer '+await authenticate(env)});
  const found = dict(result.data);
  const shipments = Array.isArray(found.shipments) ? found.shipments : [found.shipments];
  const shipment = dict(shipments[0]);
  const shipmentId = numericId(shipment.id ?? shipment.shipment_id);
  if (shipment.shipment_id != null && numericId(shipment.shipment_id) !== shipmentId) throw mismatch();
  if (numericId(found.id)!==orderId || String(found.channel_order_id)!==order.orderNumber ||
      String(found.customer_pincode)!==order.shippingAddress.zip || shipments.length!==1 || !shipmentId) throw mismatch();
  await save(env,row,{...order,shiprocket:{state:'created',orderId,shipmentId,at}},true);
  return json({message:'Existing Shiprocket parcel linked. No shipment was created.'});
}

// Rotate by last check, so a bad reference cannot starve the rest of the queue.
// A manual booking is link-only. This reader never creates shipping orders.
export async function syncTracking(env: TrackingEnv) {
  if (env.RAZORPAY_MODE !== 'live' || env.ORDER_TRACKING_PAUSED === 'true') return;
  const q = getQikinkCredentials('live',env).configured;
  const s = Boolean(env.SHIPROCKET_API_EMAIL && env.SHIPROCKET_API_PASSWORD);
  if (!q && !s) return;
  const rows = await env.DB.prepare(`SELECT * FROM orders o WHERE is_test=0 AND dispatch_state='done'
    AND json_extract(payload,'$.paymentProvider')='razorpay' AND json_extract(payload,'$.paymentStatus')='paid'
    AND json_extract(payload,'$.gateway')='Prepaid' AND json_extract(payload,'$.status') NOT IN ('delivered','cancelled')
    AND COALESCE(json_extract(payload,'$.tracking.paused'),0)=0 AND json_array_length(payload,'$.items')>0
    AND ((?=1 AND json_extract(payload,'$.qikinkSyncState')='synced_live'
      AND json_extract(payload,'$.qikinkOrderId') IS NOT NULL AND NOT EXISTS
      (SELECT 1 FROM json_each(o.payload,'$.items') i WHERE json_extract(i.value,'$.fulfillmentProvider')='supplier'))
    OR (?=1 AND json_extract(payload,'$.shiprocket.state')='created' AND NOT EXISTS
      (SELECT 1 FROM json_each(o.payload,'$.items') i WHERE COALESCE(json_extract(i.value,'$.fulfillmentProvider'),'')!='supplier')))
    ORDER BY COALESCE(json_extract(payload,'$.tracking.checkedAt'),''),created_at LIMIT 5`).bind(Number(q),Number(s)).all<StoredOrder>();
  let token: Promise<string> | undefined;
  for (const row of rows.results) {
    try { await refresh(env,row,()=>token ??= authenticate(env)); }
    catch { console.error('Tracking update needs review'); }
  }
}
