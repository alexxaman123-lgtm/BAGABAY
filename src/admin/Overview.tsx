import { useMemo, useState } from 'react';
import { CalendarDays, Download, AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ChevronRight } from 'lucide-react';
import { formatInr } from '../utils/commerceRules';
import { Audience, Performance } from './Insights';
import { Bars, TimeChart } from './charts';
import { before, bestsellers, dayOf, fromIso, groupLines, isoDay, paid, RANGES, real, series, spanFor, spanLabel, totals, within, type RangeId, type Span } from './stats';
import type { Desk } from './types';
import { buyer, Card, Empty, moment, plural, shortInr, STATUS, STATUSES, StatusChip, Thumb, tidy } from './ui';

/** One date range, shared by the overview and analytics so switching between them never changes the period. */
export interface Period { range: RangeId; custom: Span }
export const firstPeriod = (): Period => ({ range: '30', custom: { from: dayOf(Date.now()) - 29, to: dayOf(Date.now()) } });
export function PeriodPicker({ period, onChange, span, desk, title }: { desk: Desk; title: string; period: Period; onChange: (period: Period) => void; span: Span }) {
  const today = isoDay(dayOf(Date.now())), set = (edge: 'from' | 'to', iso: string) => { if (iso) onChange({ range: 'custom', custom: { ...period.custom, [edge]: fromIso(iso) } }); };
  const download = () => {
    const rows = series(desk.data.orders, span, list => totals(list).revenue);
    const csv = ['Period,Revenue (INR),Orders,Customers,Average order (INR)', ...rows.map((row,i) => {
      const end = rows[i+1] ? Number(rows[i+1].key)-1 : span.to;
      const current = totals(within(desk.data.orders,{from:Number(row.key),to:end}));
      return ['"'+row.label+'"',row.value,current.orders,current.customers,current.average.toFixed(2)].join(',');
    })].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
    a.download = 'Bagabay-'+isoDay(span.from)+'-'+isoDay(span.to)+'.csv'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  return <div className="adm-period">
    <div className="bb-heading"><h1>{title}</h1><small>{spanLabel(span)} · IST</small></div>
    <label className="adm-select"><CalendarDays size={16}/><span className="sr-only">Date range</span><select value={period.range} onChange={event => { const range = event.target.value as RangeId; onChange({ range, custom: range === 'custom' ? span : period.custom }); }}>{RANGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
    {period.range === 'custom' ? <span className="adm-dates"><input type="date" aria-label="From" max={today} value={isoDay(period.custom.from)} onChange={event => set('from', event.target.value)} /> to <input type="date" aria-label="To" max={today} value={isoDay(period.custom.to)} onChange={event => set('to', event.target.value)} /></span> : null}
    <button className="adm-button" onClick={download} aria-label="Export report"><Download size={16}/><span>Export</span></button>
  </div>;
}

export function Figure({ label, value, now, was, note }: { label: string; value: string; now?: number; was?: number; note?: string }) {
  const change = now !== undefined && was ? Math.round((now - was) / was * 100) : null;
  return <div className="adm-figure"><p>{label}</p><strong>{value}</strong><small>{change !== null && <span data-up={change > 0 || undefined} data-down={change < 0 || undefined}>{change > 0 ? <ArrowUp size={13} aria-label="Up" /> : change < 0 ? <ArrowDown size={13} aria-label="Down" /> : null}{Math.abs(change)}%</span>}{change !== null ? ' ' : ''}{note ?? (change !== null ? 'from the period before' : 'No earlier period to compare')}</small></div>;
}

export function Overview({ desk, period, onPeriod }: { desk: Desk; period: Period; onPeriod: (period: Period) => void }) {
  const { data, go, openOrder } = desk, [reading, setReading] = useState(false);
  const span = spanFor(period.range, data.orders, period.custom);
  const view = useMemo(() => {
    const orders = within(data.orders, span);
    return { orders, best: bestsellers(orders).slice(0,5) };
  }, [data.orders, span.from, span.to]);
  const open = data.openPayments ?? [], counted = real(view.orders);
  const shippingReview = data.orders.filter(o=>o.shiprocket?.state==='review');

  // Things that wait for a person, whatever dates are chosen above.
  const today = dayOf(Date.now()), waiting = paid(data.orders).filter(o => o.status === 'pending'), old = waiting.filter(o => today - dayOf(o.createdAt) >= 2), refused = real(data.orders).filter(o => o.qikinkSyncState === 'failed' && o.status === 'pending');
  const review = open.filter(p => p.state === 'review'), untracked = real(data.orders).filter(o => o.status === 'shipped' && !o.shipment);
  const tasks = [
    { when: shippingReview.length, text: 'Check '+plural(shippingReview.length,'order')+' in Shiprocket', act: () => shippingReview.length===1 ? openOrder(shippingReview[0].id) : go('fulfilment') },
    { when: review.length, text: plural(review.length, 'payment needs', 'payments need') + ' checking in Razorpay', act: () => go('payments') },
    { when: refused.length, text: plural(refused.length, 'order was', 'orders were') + ' refused by Qikink', act: () => refused.length === 1 ? openOrder(refused[0].id) : go('fulfilment') },
    { when: old.length, text: plural(old.length, 'paid order has', 'paid orders have') + ' waited two days or more', act: () => go('orders', 'status:pending') },
    { when: waiting.length - old.length, text: plural(waiting.length - old.length, 'new paid order') + ' to send to print', act: () => go('orders', 'status:pending') },
    { when: untracked.length, text: plural(untracked.length, 'shipped order has', 'shipped orders have') + ' no tracking number', act: () => go('orders', 'status:shipped') },
  ].filter(task => task.when > 0);
  const markRead = async () => { setReading(true); const result = await desk.send('/api/admin/notifications/read', 'POST', {}); if (result.ok) await desk.refresh(); else desk.say('Could not mark the notifications as read.', false); setReading(false); };

  return <>
    <PeriodPicker title="Overview" desk={desk} period={period} onChange={onPeriod} span={span} />
    <div className="bb-board">
      <Performance orders={data.orders} span={span} all={period.range==='all'} />
      <Audience desk={desk} orders={view.orders}/>
      <div className="bb-latest">
      <Card title="Recent orders" flush aside={<button type="button" className="adm-link" onClick={() => go('orders')}>All orders</button>}>
        {counted.length ? <ul className="adm-list">{counted.slice(0, 5).map(order => <li key={order.id}><button type="button" onClick={() => openOrder(order.id)}><Thumb src={order.items[0]?.imageUrl ?? ''} size={40} /><span><b>#{order.orderNumber}{order.isTest ? ' (test)' : ''}</b><small>{buyer(order)} · {order.shippingAddress.city}</small></span><StatusChip status={order.status} /><b className="num">{formatInr(order.totalInr)}</b></button></li>)}</ul> : <Empty>No orders in this period.</Empty>}
      </Card>
      </div>
      <Audience desk={desk} orders={view.orders} region/>
    </div>
    <div className="adm-stages" role="group" aria-label="Orders from this period by stage">
      {STATUSES.filter(status => status !== 'cancelled').map(status => <button type="button" key={status} data-tone={status} onClick={() => go('orders', 'status:' + status + '@' + span.from + '-' + span.to)}><i aria-hidden="true" /><span>{STATUS[status]}</span><strong>{counted.filter(o => o.status === status).length}</strong></button>)}
      <button type="button" data-tone="open" onClick={() => go('payments')}><i aria-hidden="true" /><span>Unfinished payments</span><strong>{within(open, span).length}</strong></button>
    </div>
    <div className="adm-grid-2">
      <Card title="Bestselling artworks" aside={<button type="button" className="adm-link" onClick={() => go('analytics')}>See analytics</button>}>
        <Bars empty="No paid orders in this period." rows={view.best.map(item => ({ key: item.key, label: item.label, value: item.units, shown: item.units + ' sold', note: formatInr(item.value), image: <Thumb src={item.imageUrl ?? ''} size={40} /> }))} />
      </Card>
      <div className="adm-stack">
      <Card title="Needs attention" aside={<span className="adm-muted">Right now</span>}>
        {tasks.length ? <ul className="adm-tasks">{tasks.map(task => <li key={task.text}><button type="button" onClick={task.act}><AlertTriangle size={17} aria-hidden="true" /><span>{task.text}</span><ChevronRight size={16} aria-hidden="true" /></button></li>)}</ul>
          : <p className="adm-clear"><CheckCircle2 size={18} aria-hidden="true" />Nothing is waiting for you.</p>}
      </Card>
      <div id="bb-notifications">
      <Card title="Notifications" flush aside={data.metrics.unreadNotifications > 0 ? <button type="button" className="adm-link" disabled={reading} onClick={markRead}>Mark all as read</button> : undefined}>
        {data.notifications.length ? <ul className="adm-notes">{data.notifications.map(note => <li key={note.id} data-new={!note.read || undefined}><button type="button" disabled={!note.orderId} onClick={() => note.orderId && openOrder(note.orderId)}><b>{tidy(note.title)}</b><time dateTime={note.createdAt}>{moment(note.createdAt)}</time><span>{tidy(note.message)}</span></button></li>)}</ul> : <Empty>New orders and fulfilment updates appear here.</Empty>}
      </Card>
      </div></div>
    </div>
  </>;
}

/** 24x36-floater-gold is sold as one size in three finishes. */
const sizeName = (size: string) => size.split('-')[0].replace('x', ' × ') + ' in';
export function Analytics({ desk, period, onPeriod }: { desk: Desk; period: Period; onPeriod: (period: Period) => void }) {
  const { data } = desk, span = spanFor(period.range, data.orders, period.custom);
  const view = useMemo(() => {
    const orders = within(data.orders, span), categories = new Map(data.products.map(p => [p.id, p.category as string]));
    const places = new Map<string, { units: number; value: number }>();
    for (const order of paid(orders)) { const name = order.shippingAddress.province || 'Not given', place = places.get(name) ?? { units: 0, value: 0 }; place.units++; place.value += order.totalInr; places.set(name, place); }
    return {
      now: totals(orders), was: period.range === 'all' ? null : totals(within(data.orders, before(span))),
      revenue: series(data.orders, span, list => totals(list).revenue), average: series(data.orders, span, list => totals(list).average),
      works: bestsellers(orders).slice(0, 10), sizes: groupLines(orders, line => ({ key: line.size.split('-')[0], label: sizeName(line.size) })),
      groups: groupLines(orders, line => { const name = categories.get(line.productId) ?? 'No longer in the catalogue'; return { key: name, label: name }; }),
      places: [...places].map(([name, place]) => ({ key: name, label: name, ...place })).sort((a, b) => b.value - a.value).slice(0, 10),
    };
  }, [data.orders, data.products, span.from, span.to, period.range]);
  const { now, was } = view, none = 'No paid orders in this period.';
  return <>
    <PeriodPicker desk={desk} title="Analytics" period={period} onChange={onPeriod} span={span} />
    <div className="adm-figures">
      <Figure label="Revenue" value={formatInr(now.revenue)} now={now.revenue} was={was?.revenue} note={was ? undefined : formatInr(now.delivered) + ' delivered'} />
      <Figure label="Canvases sold" value={now.units.toLocaleString('en-IN')} now={now.units} was={was?.units} note={was ? undefined : 'in ' + plural(now.paidOrders, 'paid order')} />
      <Figure label="Discounts given" value={formatInr(now.discounts)} note={now.revenue ? Math.round(now.discounts / (now.revenue + now.discounts) * 100) + '% of the full price' : 'No paid orders'} />
      <Figure label="Customers who ordered again" value={now.repeat.toLocaleString('en-IN')} note={'of ' + plural(now.customers, 'customer') + ' in this period'} />
    </div>
    <div className="adm-grid-2">
      <Audience desk={desk} orders={within(data.orders,span)} expanded/>
      <Audience desk={desk} orders={within(data.orders,span)} region expanded/>
    </div>
    <div className="adm-grid-2">
      <Card title="Revenue"><TimeChart title="Revenue" points={view.revenue} format={formatInr} tick={shortInr} /></Card>
      <Card title="Average order value"><TimeChart title="Average order value" kind="columns" points={view.average} format={formatInr} tick={shortInr} /></Card>
    </div>
    <div className="adm-grid-2">
      <Card title="Artworks" aside={<span className="adm-muted">Sales before discounts</span>}><Bars empty={none} rows={view.works.map(i => ({ key: i.key, label: i.label, value: i.units, shown: i.units + ' sold', note: formatInr(i.value), image: <Thumb src={i.imageUrl ?? ''} size={36} /> }))} /></Card>
      <div className="adm-stack">
        <Card title="Sizes"><Bars empty={none} rows={view.sizes.map(i => ({ key: i.key, label: i.label, value: i.units, shown: i.units + ' sold', note: formatInr(i.value) }))} /></Card>
        <Card title="Collections"><Bars empty={none} rows={view.groups.map(i => ({ key: i.key, label: i.label, value: i.units, shown: i.units + ' sold', note: formatInr(i.value) }))} /></Card>
      </div>
    </div>
    <div className="adm-grid-2">
      <Card title="Where orders go"><Bars empty={none} rows={view.places.map(i => ({ key: i.key, label: i.label, value: i.value, shown: formatInr(i.value), note: plural(i.units, 'order') }))} /></Card>
      <Card title="Costs you have recorded"><dl className="adm-facts">
        <div><dt>Orders with costs entered</dt><dd>{now.costed} of {now.paidOrders}</dd></div><div><dt>Revenue from those orders</dt><dd>{formatInr(now.costs + now.contribution)}</dd></div><div><dt>Recorded costs, including refunds</dt><dd>{formatInr(now.costs)}</dd></div><div><dt>Left after those costs</dt><dd><b>{formatInr(now.contribution)}</b></dd></div>
      </dl><p className="adm-note">This covers only orders where you entered the actual costs. It is not net profit.</p></Card>
    </div>
  </>;
}
