import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { QikinkOrderPayload } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { real } from './stats';
import type { Desk } from './types';
import { buyer, Card, Chip, Empty, Finder, moment, plural, StatusChip, Tabs, Thumb } from './ui';

const STAGES = [['pending', 'To send'], ['synced_to_qikink', 'Sent to print'], ['in_production', 'Being printed'], ['ready_to_dispatch', 'Ready to dispatch'], ['shipped', 'Dispatched']] as const;

export function Fulfilment({ desk }: { desk: Desk }) {
  const { data, send } = desk, orders = real(data.orders), [stage, setStage] = useState<string>('pending'), [testing, setTesting] = useState(false), [tested, setTested] = useState<{ ok: boolean; message: string } | null>(null), [query, setQuery] = useState('');
  const list = orders.filter(o => o.status === stage), q = query.trim().toLowerCase();
  const test = async () => { setTesting(true); setTested(null); const result = await send<{ ok?: boolean }>('/api/admin/qikink/test', 'POST', { environment: 'live' }); setTested({ ok: result.ok && result.data.ok === true, message: result.data.message || result.data.error || 'Could not test the connection.' }); setTesting(false); };

  const [chosen, setChosen] = useState(data.orders[0]?.id ?? ''), [preview, setPreview] = useState<{ id: string; payload: QikinkOrderPayload | null } | null>(null);
  useEffect(() => {
    if (!chosen) return;
    let active = true;
    void send<{ payload?: QikinkOrderPayload }>('/api/admin/orders/' + encodeURIComponent(chosen) + '/qikink-payload', 'GET').then(result => { if (active) setPreview({ id: chosen, payload: (result.ok && result.data.payload) || null }); });
    return () => { active = false; };
  }, [chosen, send]);
  const codes = data.products.flatMap(p => Object.values(p.variants).map(v => ({ p, v }))).filter(({ p, v }) => !q || [p.title, v.label, v.qikinkSku].some(text => text.toLowerCase().includes(q)));
  return <>
    <Card title="Shiprocket" aside={<button className="adm-link" onClick={()=>desk.go('integrations')}>Manage connection</button>}>
      <p className="adm-note">Shipping orders for the canvas supplier. Open an order to check its shipment ID.</p>
      <dl className="adm-facts adm-facts-row">{(['created','sending','review'] as const).map(state=><div key={state}><dt>{state==='created'?'Created':state==='sending'?'Sending':'Needs review'}</dt><dd>{orders.filter(o=>o.shiprocket?.state===state).length}</dd></div>)}</dl>
      {orders.filter(o=>o.shiprocket?.state==='review').map(o=><button key={o.id} className="adm-button" onClick={()=>desk.openOrder(o.id)}>Review #{o.orderNumber}</button>)}
    </Card>
    <Card title="Qikink connection" aside={<button type="button" className="adm-button" disabled={testing || !data.qikink.configured} onClick={() => void test()}><RefreshCw size={16} aria-hidden="true" className={testing ? 'adm-spin' : undefined} />{testing ? 'Testing' : 'Test connection'}</button>}>
      <dl className="adm-facts adm-facts-row"><div><dt>Status</dt><dd>{data.qikink.configured ? <Chip tone="delivered">Connected</Chip> : <Chip tone="pending">Add live credentials in Cloudflare</Chip>}</dd></div><div><dt>Sends paid orders by itself</dt><dd>{data.qikink.autoSyncEnabled ? 'On, after the cancellation window' : 'Off, send each order by hand'}</dd></div><div><dt>Client ID</dt><dd className="adm-code">{data.qikink.clientIdMasked}</dd></div></dl>
      {tested && <p className="adm-notice" data-bad={!tested.ok || undefined} role="status">{tested.message}</p>}
      <p className="adm-note">The test places no order.</p>
    </Card>
    <Tabs label="Stage" value={stage} onChange={setStage} options={STAGES.map(([id, label]) => ({ id: id as string, label, count: orders.filter(o => o.status === id).length }))} />
    <div className="adm-card" data-flush>{list.length ? <div className="adm-scroll"><table className="adm-table adm-table-tap"><thead><tr><th scope="col">Order</th><th scope="col">Artwork</th><th scope="col">Made by</th><th scope="col">Tracking</th><th scope="col">Status</th></tr></thead><tbody>{list.map(o => <tr key={o.id} onClick={() => desk.openOrder(o.id)}>
      <td data-head><button type="button" className="adm-row-link" onClick={event => { event.stopPropagation(); desk.openOrder(o.id); }}>#{o.orderNumber}</button><small>{buyer(o)}, {moment(o.createdAt)}</small></td>
      <td data-label="Artwork"><span className="adm-art"><Thumb src={o.items[0]?.imageUrl ?? ''} /><span>{o.items[0]?.title}{o.items.length > 1 && <small>and {plural(o.items.length - 1, 'more item')}</small>}</span></span></td>
      <td data-label="Made by">{[...new Set(o.items.map(i => i.fulfillmentProvider === 'supplier' ? 'Canvas supplier' : 'Qikink'))].join(' and ')}<small className={o.qikinkSyncState === 'failed' ? 'adm-bad' : undefined}>{o.qikinkSyncState === 'failed' ? 'Refused, open to see why' : o.qikinkOrderId}</small></td>
      <td data-label="Tracking">{o.shiprocket && <small>Shiprocket · {o.shiprocket.orderId || o.shiprocket.state}</small>}{o.shipment ? <>{o.shipment.carrier}<small className="adm-code">{o.shipment.trackingNumber}</small></> : <span className="adm-muted">None yet</span>}</td><td data-label="Status"><StatusChip status={o.status} /></td></tr>)}</tbody></table></div> : <Empty>No orders at this stage.</Empty>}</div>
    <div className="adm-grid-2">
      <Card title="Product codes" flush aside={<Finder value={query} onChange={setQuery} label="Search artwork or SKU" />}><div className="adm-scroll adm-tall"><table className="adm-table"><thead><tr><th scope="col">Artwork and size</th><th scope="col">SKU</th><th scope="col" className="num">Price</th></tr></thead><tbody>{codes.map(({ p, v }) => <tr key={p.id + v.size}><td data-head>{p.title}<small>{v.label}{v.inStock ? '' : ', out of stock'}</small></td><td data-label="SKU" className="adm-code">{v.fulfillmentProvider === 'supplier' ? 'Canvas supplier' : v.qikinkSku || <span className={v.inStock ? 'adm-bad' : 'adm-muted'}>Missing</span>}</td><td data-label="Price" className="num">{formatInr(v.priceInr)}</td></tr>)}</tbody></table></div></Card>
      <Card title="What Qikink receives" flush aside={data.orders.length ? <label className="adm-select"><span className="sr-only">Order to preview</span><select value={chosen} onChange={event => setChosen(event.target.value)}>{data.orders.map(o => <option key={o.id} value={o.id}>#{o.orderNumber}</option>)}</select></label> : undefined}><pre className="adm-payload" tabIndex={0} aria-label="Order data sent to Qikink">{preview?.id === chosen && preview.payload ? JSON.stringify(preview.payload, null, 2) : chosen ? 'No preview for this order.' : 'The first order will show here.'}</pre></Card>
    </div>
  </>;
}
