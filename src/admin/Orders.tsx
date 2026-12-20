import { useEffect, useState, type FormEvent } from 'react';
import { CustomerProfile } from './CustomerProfile';
import { Copy, Send, X } from 'lucide-react';
import type { Order, OrderStatus } from '../types/commerce';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { spanLabel, within } from './stats';
import type { Desk } from './types';
import { buyer, Chip, Empty, Facts, Finder, moment, PaymentChip, plural, Sheet, STATUS, STATUSES, StatusChip, Tabs, Thumb, tidy } from './ui';

const sizeOf = (item: Order['items'][number]) => item.variantLabel ?? PRINT_SIZE_SPECS[item.size]?.label ?? item.size;
const matches = (order: Order, query: string) => !query || [order.orderNumber, buyer(order), order.shippingAddress.city, order.shippingAddress.province, order.source, order.shiprocket?.orderId, order.shippingAddress.email, order.shippingAddress.phone, order.razorpayPaymentId, order.shipment?.trackingNumber, ...order.items.map(i => i.title)].some(text => text?.toLowerCase().includes(query));

/** `start` arrives from other sections: "status:shipped", with "@20430-20459" to keep to those days, or words to search for. */
export function Orders({ desk, start }: { desk: Desk; start: string }) {
  const [, wanted, from, to] = start.match(/^status:(\w+)(?:@(\d+)-(\d+))?$/) ?? [], begin = STATUSES.find(status => status === wanted);
  const [span, setSpan] = useState(from ? { from: Number(from), to: Number(to) } : null);
  const [status, setStatus] = useState<'all' | OrderStatus>(begin ?? 'all'), [query, setQuery] = useState(begin ? '' : start), [shown, setShown] = useState(50);
  const orders = span ? within(desk.data.orders, span) : desk.data.orders, q = query.trim().toLowerCase().replace(/^#/, ''), found = orders.filter(order => matches(order, q)), list = found.filter(order => status === 'all' || order.status === status);
  return <>
    <div className="adm-bar">
      <Tabs label="Order status" value={status} onChange={value => { setStatus(value); setShown(50); }} options={[{ id: 'all' as const, label: 'All', count: found.length }, ...STATUSES.map(id => ({ id, label: STATUS[id], count: found.filter(o => o.status === id).length }))]} />
      <Finder value={query} onChange={setQuery} label="Search order, customer, city or artwork" />
    </div>
    {span && <button type="button" className="adm-filter" onClick={() => setSpan(null)}>Placed {spanLabel(span)}<X size={14} aria-label="Show all dates" /></button>}
    <div className="adm-card" data-flush>
      {list.length ? <div className="adm-scroll"><table className="adm-table adm-table-tap"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Artwork</th><th scope="col">Payment</th><th scope="col">Status</th><th scope="col" className="num">Total</th></tr></thead>
        <tbody>{list.slice(0, shown).map(order => <tr key={order.id} onClick={() => desk.openOrder(order.id)}>
          <td data-head><button type="button" className="adm-row-link" onClick={event => { event.stopPropagation(); desk.openOrder(order.id); }}>#{order.orderNumber}</button><small>{moment(order.createdAt)}</small></td>
          <td data-label="Customer">{buyer(order)}<small>{order.shippingAddress.city}, {order.shippingAddress.province}</small></td>
          <td data-label="Artwork"><span className="adm-art"><Thumb src={order.items[0]?.imageUrl ?? ''} /><span>{order.items[0]?.title}<small>{order.items.length > 1 ? 'and ' + plural(order.items.length - 1, 'more item') : order.items[0] && sizeOf(order.items[0]) + (order.items[0].quantity > 1 ? ' × ' + order.items[0].quantity : '')}</small></span></span></td>
          <td data-label="Payment"><PaymentChip order={order} /></td>
          <td data-label="Status"><StatusChip status={order.status} />{order.qikinkSyncState === 'failed' && <small className="adm-bad">Refused by Qikink</small>}</td>
          <td data-label="Total" className="num"><b>{formatInr(order.totalInr)}</b></td></tr>)}</tbody></table></div>
        : <Empty>{orders.length ? 'No orders match. Try another status or search.' : 'Orders appear here as soon as they are paid.'}</Empty>}
      {list.length > shown && <button type="button" className="adm-more" onClick={() => setShown(shown + 50)}>Show {Math.min(50, list.length - shown)} more</button>}
    </div>
  </>;
}

const MONEY = [['fulfillmentCostInr', 'Fulfilment, including shipping'], ['paymentFeeInr', 'Payment fee'], ['refundInr', 'Refund paid'], ['otherCostInr', 'Other costs']] as const;

type Delivery = Pick<Order['shippingAddress'], 'address1' | 'address2' | 'zip'> & { orderId: string };

function DeliveryAddress({ order, send, copy }: { order: Order; send: Desk['send']; copy: (text: string, name: string) => void }) {
  const [delivery, setDelivery] = useState<Delivery | null>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => { controller.abort(); setDelivery(null); }, 15_000);
    setDelivery(undefined);
    void send<Delivery>('/api/admin/orders/' + encodeURIComponent(order.id) + '/delivery', 'GET', undefined, controller.signal)
      .then(({ ok, data }) => {
        clearTimeout(timeout);
        if (controller.signal.aborted) return;
        setDelivery(ok && data?.orderId === order.id && data.address1 && data.zip ? data : null);
      });
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [attempt, order.id, send]);

  const a = order.shippingAddress;
  const address = delivery && delivery.orderId === order.id
    ? [buyer(order), delivery.address1, delivery.address2, a.city + ', ' + a.province + ' ' + delivery.zip].filter(Boolean)
    : null;
  return <>
    <h3>Deliver to {address && <button type="button" className="adm-link" onClick={() => copy(address.join('\n') + '\n' + a.phone, 'Address')}><Copy size={14} aria-hidden="true" />Copy address</button>}</h3>
    {delivery === undefined && <p role="status">Loading address…</p>}
    {delivery === null && <p role="alert">Full delivery address unavailable. <button type="button" className="adm-link" onClick={() => retry(n => n + 1)}>Try again</button></p>}
    <address>{(address ?? [buyer(order), a.city + ', ' + a.province]).map((line, i) => <span key={i}>{line}</span>)}<a href={'tel:' + a.phone}>{a.phone}</a><a href={'mailto:' + a.email}>{a.email}</a></address>
  </>;
}

export function OrderSheet({ desk, order, onClose }: { desk: Desk; order: Order; onClose: () => void }) {
  const { data, send, refresh } = desk, [busy, setBusy] = useState(''), [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [shipId, setShipId] = useState('');
  const a = order.shippingAddress, path = '/api/admin/orders/' + encodeURIComponent(order.id), supplierOnly = order.items.every(i => i.fulfillmentProvider === 'supplier');
  const copy = (text: string, name: string) => void navigator.clipboard.writeText(text).then(() => setNotice({ ok: true, text: name + ' copied.' }), () => setNotice({ ok: false, text: 'Your browser did not allow copying.' }));

  const move = async (status: OrderStatus) => {
    setBusy('status'); setNotice(null);
    const result = await send(path + '/status', 'PATCH', { status });
    if (result.ok) { await refresh(); setNotice({ ok: true, text: 'Status changed to ' + STATUS[status].toLowerCase() + '. The customer sees this when they track the order.' }); } else setNotice({ ok: false, text: result.data.error || 'The status was not changed.' });
    setBusy('');
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget), amount = (name: string) => { const text = String(form.get(name) ?? '').trim(); return text === '' ? null : Number(text); };
    setBusy('records'); setNotice(null);
    const result = await send(path + '/operations', 'PATCH', { carrier: form.get('carrier'), trackingNumber: form.get('trackingNumber'), ...Object.fromEntries(MONEY.map(([name]) => [name, amount(name)])) });
    if (result.ok) { await refresh(); setNotice({ ok: true, text: 'Shipment and cost records saved.' }); } else setNotice({ ok: false, text: result.data.error || 'Could not save the records.' });
    setBusy('');
  };
  const track = async (action: string) => {
    setBusy('tracking'); setNotice(null);
    const result = await send(path+'/tracking','POST',{action,orderId:shipId.trim()});
    await refresh();
    setNotice({ok:result.ok,text:result.data.message || result.data.error || 'Please check tracking again.'});
    setBusy('');
  };
  const print = async () => {
    setBusy('print'); setNotice(null);
    const result = await send(path + '/qikink-sync', 'POST', {});
    setNotice({ ok: result.ok, text: tidy(result.data.message || result.data.error || 'Could not reach the print partner.') });
    await refresh(); setBusy('');
  };
  // The same conditions the server checks before it accepts a dispatch.
  const blocked = supplierOnly ? 'Every item in this order is made by the canvas supplier. Arrange it with them.' : order.isTest ? 'Test orders cannot be sent.' : order.qikinkSyncState === 'synced_live' ? '' : !data.paymentsLive ? 'Sending needs Razorpay live payments.' : !data.qikink.configured ? 'Qikink is not connected yet.'
    : order.paymentProvider !== 'razorpay' || order.paymentStatus !== 'paid' || !order.razorpayOrderId || !order.razorpayPaymentId ? 'Only verified paid orders can be sent.' : order.status !== 'pending' ? 'Only pending orders can be sent.' : '';
  const steps: [string, string | undefined][] = [['Order placed', order.createdAt], ['Payment confirmed', order.paidAt], ['Sent to Qikink', order.qikinkSyncedAt]];
  for (const e of order.stageEvents ?? []) steps.push([STATUS[e.status]+' · '+e.source,e.at]);
  const linked = supplierOnly ? order.shiprocket?.state==='created' : order.items.every(i=>i.fulfillmentProvider!=='supplier') && !!order.qikinkOrderId;
  const trackable = !order.isTest && order.paymentStatus==='paid' && !['cancelled','delivered'].includes(order.status);

  return <Sheet title={<>Order #{order.orderNumber}</>} onClose={onClose} busy={Boolean(busy)}>
    <div className="adm-sheet-body">
      <div className="adm-chips"><StatusChip status={order.status} /><PaymentChip order={order} /></div>
      {notice && <p className="adm-notice" data-bad={!notice.ok || undefined} role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
      <label className="adm-field"><span>Order status</span><select value={order.status} disabled={Boolean(busy)} onChange={event => void move(event.target.value as OrderStatus)}>{STATUSES.map(id => <option key={id} value={id}>{STATUS[id]}</option>)}</select></label>

      <h3>Items</h3>
      <ul className="adm-items">{order.items.map(item => <li key={item.productId + item.size}><Thumb src={item.imageUrl} size={64} /><span><b>{item.title}</b><small>{sizeOf(item)} × {item.quantity}</small><small>{item.fulfillmentProvider === 'supplier' ? 'Canvas supplier' : 'Qikink ' + (item.sku || 'SKU missing')}</small></span><b className="num">{formatInr(item.lineTotalInr)}</b></li>)}</ul>
      <dl className="adm-facts"><div><dt>Subtotal</dt><dd>{formatInr(order.subtotalInr)}</dd></div>{order.discountInr > 0 && <div><dt>Discount</dt><dd>−{formatInr(order.discountInr)}</dd></div>}<div><dt>Delivery</dt><dd>{order.shippingInr ? formatInr(order.shippingInr) : 'Included'}</dd></div><div><dt><b>Total</b></dt><dd><b>{formatInr(order.totalInr)}</b></dd></div></dl>

      <DeliveryAddress key={order.id} order={order} send={send} copy={copy} />

      <h3>Acquisition</h3>
      <Facts rows={[[ 'Channel',order.source || 'Unknown' ],['Region',a.city+', '+a.province]]}/>
      {order.shiprocket && <><h3>Shiprocket</h3><Facts rows={[['Handoff',order.shiprocket.state==='created'?'Order created':order.shiprocket.state==='review'?'Needs review':order.shiprocket.state==='manual'?'Manual booking reserved':'Sending'],['Order ID',order.shiprocket.orderId||'—'],['Shipment ID',order.shiprocket.shipmentId||'—']]}/>
        <p className="adm-note">{order.shiprocket.message || (order.shiprocket.state==='created'?'Manage courier assignment, pickup and cancellation in Shiprocket. Changing this store status does not cancel a shipping order.':'Check Shiprocket before resending manually.')}</p></>}
      {trackable && <section>
        <h3>Website tracking</h3>
        <p className="adm-note">Choose a stage above to update Track Order. Mark dispatched only after the courier picks up the parcel.</p>
        {linked && <>
          <p className="adm-note">{order.tracking?.paused ? 'Automatic tracking paused.' : 'Automatic checks use linked shipment data when credentials are active.'}
            {order.tracking && ' Last action · '+order.tracking.source+' · '+moment(order.tracking.checkedAt)}</p>
          {order.tracking?.issue && <p className="adm-notice" data-bad>{order.tracking.issue}</p>}
          <div className="bb-track-controls">
            <button type="button" className="adm-button" disabled={!!busy} onClick={()=>void track('refresh')}>Check tracking now</button>
            <button type="button" className="adm-button" disabled={!!busy} onClick={()=>void track(order.tracking?.paused?'resume':'pause')}>{order.tracking?.paused?'Resume tracking':'Pause auto updates'}</button>
          </div>
        </>}
        {supplierOnly && !order.shiprocket && <>
          <p className="adm-note">For a manual booking, reserve this order first. That blocks automatic creation. Use {order.orderNumber} as the Shiprocket channel order number.</p>
          <button type="button" className="adm-button" disabled={!!busy} onClick={()=>void track('manual')}>Reserve for manual Shiprocket booking</button>
        </>}
        {supplierOnly && ['manual','review'].includes(order.shiprocket?.state || '') && <>
          <p className="adm-note">Link the existing parcel for {order.orderNumber}. Use the numeric Shiprocket order ID. No new shipment will be created.</p>
          <div className="bb-track-controls"><label className="adm-field"><span>Shiprocket order ID</span>
            <input inputMode="numeric" value={shipId} onChange={e=>setShipId(e.target.value)} maxLength={20}/></label>
            <button type="button" className="adm-button" disabled={!!busy || !/^\d+$/.test(shipId.trim())} onClick={()=>void track('link')}>Verify and link</button></div>
        </>}
        {!supplierOnly && order.items.some(i=>i.fulfillmentProvider==='supplier') && <p className="adm-note">Mixed suppliers · review both parcels and update the order manually.</p>}
      </section>}
      <h3>History</h3>
      <ol className="adm-steps">{steps.filter(([, at]) => at).map(([name, at]) => <li key={name+at}><span>{name}</span><time dateTime={at}>{moment(at!)}</time></li>)}</ol>
      <Facts rows={[['Payment', order.razorpayPaymentId ? <button type="button" className="adm-link" onClick={() => copy(order.razorpayPaymentId!, 'Payment ID')}>{order.razorpayPaymentId}</button> : order.gateway], ['Qikink order', order.qikinkOrderId || (supplierOnly ? 'Made by the canvas supplier' : 'Not sent yet')]]} />

      <h3>Print fulfilment</h3>
      {order.qikinkLastResponse && <p className="adm-note">{tidy(order.qikinkLastResponse)}</p>}
      {order.qikinkSyncState === 'synced_live' ? <p className="adm-note">This order is already with Qikink.</p> : <><button type="button" className="adm-button adm-primary" disabled={Boolean(blocked) || Boolean(busy)} onClick={() => void print()}><Send size={16} aria-hidden="true" />{busy === 'print' ? 'Sending' : 'Send to Qikink'}</button>{blocked && <p className="adm-note">{blocked}</p>}</>}

      <form key={order.id+':'+(order.shipment?.trackingNumber ?? '')+':'+(order.shipment?.carrier ?? '')} onSubmit={save} className="adm-form">
        <h3>Shipment</h3>
        <div className="adm-pair"><label className="adm-field"><span>Carrier</span><input name="carrier" defaultValue={order.shipment?.carrier ?? ''} maxLength={80} /></label><label className="adm-field"><span>Tracking number</span><input name="trackingNumber" defaultValue={order.shipment?.trackingNumber ?? ''} maxLength={100} /></label></div>
        <h3>Actual costs</h3>
        <p className="adm-note">Enter all four amounts in rupees, using 0 where there was none, or leave all four blank.</p>
        <div className="adm-pair">{MONEY.map(([name, label]) => <label key={name} className="adm-field"><span>{label}</span><input name={name} type="number" inputMode="decimal" min={0} step="0.01" defaultValue={order.finance?.[name] ?? ''} /></label>)}</div>
        <button type="submit" className="adm-button" disabled={Boolean(busy)}>{busy === 'records' ? 'Saving' : 'Save shipment and costs'}</button>
      </form>
    </div>
  </Sheet>;
}

export function Payments({ desk }: { desk: Desk }) {
  const { data } = desk, open = data.openPayments ?? [], [tab, setTab] = useState<'open' | 'paid'>(open.length ? 'open' : 'paid'), [query, setQuery] = useState('');
  const q = query.trim().toLowerCase(), done = data.orders.filter(o => o.paymentStatus === 'paid' && matches(o, q)), left = open.filter(p => !q || p.orderNumber.toLowerCase().includes(q) || p.razorpayOrderId?.toLowerCase().includes(q) || p.items.some(i => i.title.toLowerCase().includes(q)));
  return <>
    <p className="adm-lead">{data.paymentsLive ? <Chip tone="delivered">Razorpay live payments are on</Chip> : <Chip tone="pending">Razorpay live payments are off</Chip>}<a href="https://dashboard.razorpay.com/" target="_blank" rel="noreferrer">Open Razorpay for refunds, settlements and decline reasons</a></p>
    <div className="adm-bar"><Tabs label="Payments" value={tab} onChange={setTab} options={[{ id: 'open', label: 'Unfinished', count: left.length }, { id: 'paid', label: 'Paid', count: done.length }]} /><Finder value={query} onChange={setQuery} label="Search order, artwork or Razorpay ID" /></div>
    <div className="adm-card" data-flush>{tab === 'open' ? <>
      <p className="adm-note adm-inset">Checkouts where no payment was confirmed. The customer may have closed the window or had a card declined. Nothing is owed on these. Only “Check in Razorpay” needs you.</p>
      {left.length ? <div className="adm-scroll"><table className="adm-table"><thead><tr><th scope="col">Checkout</th><th scope="col">Artwork</th><th scope="col">Razorpay order</th><th scope="col">State</th><th scope="col" className="num">Amount</th></tr></thead><tbody>{left.slice(0, 200).map(p => <tr key={p.id}>
        <td data-head><b>{p.orderNumber}</b><small>{moment(p.createdAt)}</small></td><td data-label="Artwork"><span className="adm-art"><Thumb src={p.items[0]?.imageUrl ?? ''} /><span>{p.items[0]?.title}{p.items.length > 1 && <small>and {plural(p.items.length - 1, 'more item')}</small>}</span></span></td><td data-label="Razorpay order" className="adm-code">{p.razorpayOrderId ?? 'Not created'}</td>
        <td data-label="State">{p.state === 'review' ? <Chip tone="bad">Check in Razorpay</Chip> : <Chip tone="cancelled">Not completed</Chip>}{!p.live && <small>Test mode</small>}</td><td data-label="Amount" className="num"><b>{formatInr(p.totalInr)}</b></td></tr>)}</tbody></table></div> : <Empty>No unfinished checkouts.</Empty>}
    </> : done.length ? <div className="adm-scroll"><table className="adm-table adm-table-tap"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Payment ID</th><th scope="col">Confirmed</th><th scope="col" className="num">Amount</th></tr></thead><tbody>{done.slice(0, 200).map(o => <tr key={o.id} onClick={() => desk.openOrder(o.id)}>
      <td data-head><button type="button" className="adm-row-link" onClick={event => { event.stopPropagation(); desk.openOrder(o.id); }}>#{o.orderNumber}</button>{o.isTest && <small>Test order</small>}</td><td data-label="Customer">{buyer(o)}</td><td data-label="Payment ID" className="adm-code">{o.razorpayPaymentId}</td><td data-label="Confirmed">{moment(o.paidAt ?? o.createdAt)}</td><td data-label="Amount" className="num"><b>{formatInr(o.totalInr)}</b>{Boolean(o.finance?.refundInr) && <small>{formatInr(o.finance!.refundInr)} refunded</small>}</td></tr>)}</tbody></table></div> : <Empty>No paid orders match.</Empty>}
    </div>
  </>;
}

export function Customers({ desk }: { desk: Desk }) {
  const [query, setQuery] = useState(''), [sort, setSort] = useState<'spent' | 'orders' | 'recent'>('spent'), q = query.trim().toLowerCase();
  const [selected, select] = useState('');
  const profile = desk.data.customers.find(c => c.id === selected);
  const matchesOrders = new Set(q ? desk.data.orders.filter(o=>!o.isTest && matches(o,q.replace(/^#/,''))).map(o=>o.id) : []);
  const list = desk.data.customers.filter(c => !q || c.orderIds?.some(id=>matchesOrders.has(id)) || [c.name, c.email, c.phone, c.city, c.province].some(text => text.toLowerCase().includes(q)))
    .sort((a, b) => sort === 'orders' ? b.ordersCount - a.ordersCount || b.totalSpentInr - a.totalSpentInr : sort === 'recent' ? b.lastOrderAt.localeCompare(a.lastOrderAt) : b.totalSpentInr - a.totalSpentInr);
  return <>
    <div className="adm-bar"><Tabs label="Sort customers" value={sort} onChange={setSort} options={[{ id: 'spent', label: 'Highest spend' }, { id: 'orders', label: 'Most orders' }, { id: 'recent', label: 'Most recent' }]} /><Finder value={query} onChange={setQuery} label="Search by name, contact, city, order or AWB" /></div>
    {profile && <CustomerProfile key={profile.id} customer={profile} desk={desk} onClose={()=>select('')}/>}
    {desk.data.customerSyncPending && <p role="status" className="adm-note">Importing previous purchases. Totals are partial until sync finishes.</p>}
    {desk.data.customerSyncError ? <p role="alert" className="adm-notice" data-bad>Customer profiles are temporarily unavailable. Orders are still accessible.</p> :
    <div className="adm-card" data-flush>{list.length ? <div className="adm-scroll"><table className="adm-table adm-table-tap"><thead><tr><th scope="col">Customer</th><th scope="col">Contact</th><th scope="col">Location</th><th scope="col">Last order</th><th scope="col" className="num">Orders</th><th scope="col" className="num">Total paid</th></tr></thead><tbody>{list.map(c => <tr key={c.id || c.email} onClick={e => {
        if (c.id && !(e.target as HTMLElement).closest('a,button')) select(c.id);
      }}>
      <td data-head>{c.id ? <button type="button" className="adm-row-link" aria-label={'Open customer '+c.name} onClick={()=>select(c.id!)}>{c.name}</button> : <b>{c.name}</b>}</td><td data-label="Contact"><a href={'mailto:' + c.email}>{c.email}</a><small><a href={'tel:' + c.phone}>{c.phone}</a></small></td><td data-label="Location">{c.city}, {c.province}</td><td data-label="Last order">{moment(c.lastOrderAt)}</td>
      <td data-label="Orders" className="num"><button type="button" className="adm-row-link" aria-label={'See orders from ' + c.name} onClick={() => c.id ? select(c.id) : desk.go('orders', c.email)}>{c.ordersCount}</button></td><td data-label="Total spent" className="num"><b>{formatInr(c.totalSpentInr)}</b></td></tr>)}</tbody></table></div> : <Empty>{desk.data.customers.length ? 'No customers match.' : 'Customers appear here after their first paid order.'}</Empty>}</div>}
  </>;
}
