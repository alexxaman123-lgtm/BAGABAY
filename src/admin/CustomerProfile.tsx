import { useEffect, useState } from 'react';
import type { CustomerSummary } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import type { Desk } from './types';
import { day, Facts, moment, Sheet, StatusChip, Thumb } from './ui';

type Photo = { id: string; orderId: string; at: string; size: number };
type Note = { id: string; orderId: string; at: string; author: string; kind: string; body: string };
type Activity = { notes: Note[]; files: Photo[]; canUpload: boolean };
const toDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export function CustomerProfile({ customer, desk, onClose }: { customer: CustomerSummary; desk: Desk; onClose: () => void }) {
  const { send } = desk;
  const ids = new Set(customer.orderIds);
  const orders = desk.data.orders.filter(o => !o.isTest && ids.has(o.id))
    .sort((a,b) => (b.paidAt || b.createdAt).localeCompare(a.paidAt || a.createdAt));
  const [orderId, choose] = useState(orders[0]?.id ?? '');
  const [activity, setActivity] = useState<Activity>();
  const [version, reload] = useState(0);
  const [photo, show] = useState<{id: string; dataUrl: string}>();
  const [busy, setBusy] = useState(false), [error, fail] = useState('');
  const [body, write] = useState(''), [kind, pick] = useState('Support');
  const path = '/api/admin/customers/' + customer.id;
  const active = orders.find(o => o.id === orderId);
  useEffect(() => {
    let current = true;
    void send<Activity>(path, 'GET').then(result => {
      if (!current) return;
      if (result.ok && Array.isArray(result.data.notes)) setActivity(result.data);
      else fail(result.data.error || 'Unable to load customer history.');
    });
    return () => { current = false; };
  }, [send, path, version]);

  const action = async (fn: () => Promise<void>) => {
    setBusy(true); fail('');
    try { await fn(); } catch { fail('Unable to process this file. Try a different photo.'); }
    finally { setBusy(false); }
  };
  const update = async (route: string, payload?: object, method = 'POST') => {
    const result = await send(path + route, method, payload);
    if (!result.ok) { fail(result.data.error || 'Please try again.'); return; }
    if (route === '/notes') write('');
    show(undefined); reload(v => v+1);
  };
  const upload = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) { fail('Choose a photo up to 4 MB.'); return; }
    await update('/files', { orderId, dataUrl: await toDataUrl(file) });
  };
  const view = async (id: string) => {
    const response = await send<{dataUrl:string}>(path + '/files/' + id,'GET');
    if (!response.ok) fail(response.data.error || 'Unable to open photo.');
    else show({ id, dataUrl: response.data.dataUrl });
  };
  const refunded = orders.reduce((n,o) => n + (o.finance?.refundInr ?? 0), 0);
  const oldest = orders.at(-1);
  const number = (id: string) => orders.find(o => o.id === id)?.orderNumber;
  return <Sheet title={customer.name} onClose={onClose} busy={busy}>
    <div className="adm-sheet-body bb-profile">
      <div className="adm-chips"><span>{orders.length > 1 ? 'Repeat buyer' : 'First purchase'}</span>
        {oldest && <span>Since {day(oldest.paidAt || oldest.createdAt)}</span>}</div>
      <address><a href={'mailto:'+customer.email}>{customer.email}</a><a href={'tel:'+customer.phone}>{customer.phone}</a>
        <span>{[customer.city, customer.province].filter(Boolean).join(', ')}</span></address>
      <Facts rows={[[ 'Paid orders',orders.length ],['Total paid',formatInr(customer.totalSpentInr)],
        ['Recorded refunds',formatInr(refunded)],['Marketing permission','Not recorded here']]}/>
      <h3>Purchase history</h3>
      {orders.map(o => <button type="button" key={o.id} className="bb-purchase" onClick={() => { onClose(); desk.openOrder(o.id); }}>
        {o.items[0] && <Thumb src={o.items[0].imageUrl}/>}
        <span><b>#{o.orderNumber} · {day(o.paidAt || o.createdAt)}</b>
          <small>{o.items.map(i => i.title + ' · ' + (i.variantLabel || i.size) + ' × ' + i.quantity).join(', ')}</small>
          {o.shipment?.trackingNumber && <small>AWB {o.shipment.trackingNumber}</small>}
          <StatusChip status={o.status}/></span><strong>{formatInr(o.totalInr)}</strong>
      </button>)}
      <h3>Customer care</h3>
      {error && <p className="adm-notice" data-bad role="alert">{error} <button type="button" className="adm-link" onClick={()=>{fail('');reload(v=>v+1);}}>Refresh history</button></p>}
      {!activity && !error && <p role="status">Loading activity…</p>}
      {activity && <>
        <form className="adm-form" onSubmit={e => {e.preventDefault();void action(()=>update('/notes',{orderId,body,kind}));}}>
          <div className="adm-pair">
            <label className="adm-field"><span>Related order</span><select value={orderId} onChange={e=>choose(e.target.value)} disabled={busy}>
              {orders.map(o=><option key={o.id} value={o.id}>#{o.orderNumber}</option>)}</select></label>
            <label className="adm-field"><span>Note type</span><select value={kind} onChange={e=>pick(e.target.value)} disabled={busy}>
              {['Support','Damage','Return','Preference','Resolved'].map(k=><option key={k}>{k}</option>)}</select></label>
          </div>
          <label className="adm-field"><span>Internal note</span><textarea rows={3} required maxLength={1000} value={body}
            onChange={e=>write(e.target.value)} disabled={busy} placeholder="Record the canvas, issue and next step. Avoid sensitive details."/></label>
          <p className="adm-note">Visible to the team. Saving a note never sends a message, reprint or refund.</p>
          <button type="submit" className="adm-button adm-primary" disabled={busy || !active || !body.trim()}>Save note</button>
          {activity.canUpload && <label className="adm-field"><span>Attach a private photo to #{active?.orderNumber} · up to 4 MB</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || !active} onChange={e=>{
              const file=e.target.files?.[0]; e.target.value=''; if(file) void action(()=>upload(file));
            }}/></label>}
        </form>
        <h3>Recent activity</h3>
        {!activity.notes.length && !activity.files.length && <p className="adm-note">No support history yet.</p>}
        {[...activity.notes,...activity.files].sort((a,b)=>b.at.localeCompare(a.at)).map(item=><article key={item.id}>
          <small>#{number(item.orderId)} · {moment(item.at)}</small>
          {'body' in item ? <><b>{item.kind} · {item.author}</b><p>{item.body}</p></> : <>
            <button type="button" className="adm-link" disabled={busy} onClick={()=>photo?.id===item.id?show(undefined):void action(()=>view(item.id))}>
              {photo?.id===item.id?'Hide photo':'View private photo'}</button>
            {photo?.id===item.id && <><img src={photo.dataUrl} alt={'Support evidence for #'+number(item.orderId)}/>
              <button type="button" className="adm-link" disabled={busy} onClick={()=>{
                if(window.confirm('Permanently remove this support photo?')) void action(()=>update('/files/'+item.id,undefined,'DELETE'));
              }}>Remove photo</button></>}
          </>}
        </article>)}
      </>}
    </div>
  </Sheet>;
}
