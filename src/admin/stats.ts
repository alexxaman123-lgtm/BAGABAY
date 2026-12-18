import type { Order } from '../types/commerce';

/* Every figure in the admin is worked out here from the saved orders. Days are days in India, wherever the admin is read. */
const DAY = 864e5, INDIA = 5.5 * 36e5;
export const dayOf = (time: number | string) => Math.floor((+new Date(time) + INDIA) / DAY);
const dateOf = (day: number) => new Date(day * DAY); // read it with UTC methods only
const show = (day: number, options: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' });
export const isoDay = (day: number) => dateOf(day).toISOString().slice(0, 10);
export const fromIso = (iso: string) => Math.floor(Date.parse(iso + 'T00:00:00Z') / DAY);

/** First and last day, both included. */
export interface Span { from: number; to: number }
export const RANGES = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['all', 'All time'], ['custom', 'Custom dates']] as const;
export type RangeId = typeof RANGES[number][0];

export function spanFor(range: RangeId, orders: Order[], custom: Span, now = Date.now()): Span {
  const today = dayOf(now);
  if (range === 'custom') return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from };
  if (range === 'all') return { from: Math.min(today, ...orders.map(o => dayOf(o.createdAt))), to: today };
  return { from: today - Number(range) + 1, to: today };
}
/** The same number of days immediately before. */
export const before = (span: Span): Span => ({ from: span.from - (span.to - span.from + 1), to: span.from - 1 });
export const within = <T extends { createdAt: string }>(items: T[], span: Span) => items.filter(item => { const day = dayOf(item.createdAt); return day >= span.from && day <= span.to; });
export const spanLabel = ({ from, to }: Span) => from === to ? show(from, { day: 'numeric', month: 'short', year: 'numeric' }) : show(from, { day: 'numeric', month: 'short', ...(dateOf(from).getUTCFullYear() === dateOf(to).getUTCFullYear() ? {} : { year: 'numeric' }) }) + ' to ' + show(to, { day: 'numeric', month: 'short', year: 'numeric' });

export const real = (orders: Order[]) => orders.filter(o => !o.isTest);
/** Revenue counts verified Razorpay payments only: the rule commerceMetrics() in worker/operations.ts uses. */
export const paid = (orders: Order[]) => orders.filter(o => !o.isTest && o.paymentProvider === 'razorpay' && o.paymentStatus === 'paid');
const sum = <T,>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);
const who = (order: Order) => order.shippingAddress.email.toLowerCase();

export function totals(orders: Order[]) {
  const sales = paid(orders), costed = sales.filter(o => o.finance), revenue = sum(sales, o => o.totalInr), buyers = new Map<string, number>();
  for (const order of sales) buyers.set(who(order), (buyers.get(who(order)) ?? 0) + 1);
  const costs = sum(costed, o => o.finance!.fulfillmentCostInr + o.finance!.paymentFeeInr + o.finance!.refundInr + o.finance!.otherCostInr);
  return {
    revenue, orders: real(orders).length, paidOrders: sales.length, average: sales.length ? revenue / sales.length : 0,
    customers: buyers.size, repeat: [...buyers.values()].filter(count => count > 1).length,
    units: sum(sales, o => sum(o.items, i => i.quantity)), discounts: sum(sales, o => o.discountInr),
    delivered: sum(sales.filter(o => o.status === 'delivered'), o => o.totalInr),
    costs, costed: costed.length, contribution: sum(costed, o => o.totalInr) - costs,
  };
}

export interface Point { key: string; label: string; value: number }
/** Days for short spans, weeks for a season, months beyond that. Empty ones are kept, so a quiet week shows as a quiet week. */
export function buckets(span: Span): (Span & { label: string })[] {
  const days = span.to - span.from + 1, list: (Span & { label: string })[] = [];
  if (days <= 45) for (let day = span.from; day <= span.to; day++) list.push({ from: day, to: day, label: show(day, { day: 'numeric', month: 'short' }) });
  else if (days <= 190) for (let end = span.to; end >= span.from; end -= 7) { const from = Math.max(span.from, end - 6); list.unshift({ from, to: end, label: show(from, { day: 'numeric', month: 'short' }) + ' to ' + show(end, { day: 'numeric', month: 'short' }) }); }
  else for (let from = span.from; from <= span.to;) {
    const date = dateOf(from), next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / DAY, to = Math.min(span.to, next - 1);
    list.push({ from, to, label: show(from, { month: 'short', year: 'numeric' }) });
    from = next;
  }
  return list;
}
export const series = (orders: Order[], span: Span, value: (orders: Order[]) => number): Point[] => buckets(span).map(bucket => ({ key: String(bucket.from), label: bucket.label, value: value(within(orders, bucket)) }));

export interface Share { key: string; label: string; units: number; value: number; imageUrl?: string }
/** Paid line items grouped by anything. `value` is the sale price before any discount on the order. */
export function groupLines(orders: Order[], of: (line: Order['items'][number], order: Order) => { key: string; label: string; imageUrl?: string }): Share[] {
  const groups = new Map<string, Share>();
  for (const order of paid(orders)) for (const line of order.items) {
    const { key, label, imageUrl } = of(line, order), group = groups.get(key) ?? { key, label, imageUrl, units: 0, value: 0 };
    group.units += line.quantity; group.value += line.lineTotalInr; groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.units - a.units || b.value - a.value);
}
export const bestsellers = (orders: Order[]) => groupLines(orders, line => ({ key: line.productId, label: line.title, imageUrl: line.imageUrl }));

export type AudienceUnit = 'customers' | 'orders' | 'revenue';
export type Dimension = 'source' | 'province' | 'city';
export function audience(orders: Order[], unit: AudienceUnit, dimension: Dimension) {
  const rows = new Map<string, {label:string; amount:number; orders:Order[]}>();
  const seen = new Set<string>();
  let total = 0;
  for (const order of paid(orders).sort((a,b) => a.createdAt.localeCompare(b.createdAt))) {
    const id = who(order).trim() || order.id;
    if (unit === 'customers' && seen.has(id)) continue;
    seen.add(id);
    const label = (dimension === 'source' ? order.source : order.shippingAddress[dimension])?.trim().replace(/\s+/g,' ') || 'Unknown';
    const key = label.toLowerCase(), entry = rows.get(key) ?? { label, amount:0, orders:[] };
    const value = unit === 'revenue' ? order.totalInr : 1;
    total += value; entry.amount += value; entry.orders.push(order);
    rows.set(key,entry);
  }
  return { total, rows:[...rows.values()].sort((a,b) => b.amount-a.amount).map(row => ({...row, percent:total ? row.amount/total*100 : 0})) };
}
