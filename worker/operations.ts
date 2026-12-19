import type { Order, Product } from '../src/types/commerce';
import type { Database } from './database';

export interface OperationsEnv {
  DB: Database;
  QIKINK_AUTO_DISPATCH_AFTER?: string;
  ORDER_EMAIL_START_AT?: string;
  RESEND_API_KEY?: string;
  ORDER_EMAIL_FROM?: string;
  GA4_MEASUREMENT_ID?: string;
  META_PIXEL_ID?: string;
}

export function activationDate(value?: string): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) && time <= Date.now() ? new Date(time).toISOString() : null;
}

export function verifiedCatalogMapping(order: Order, products: Product[]): boolean {
  const all = products.filter(p => p.status === 'active').flatMap(p => Object.values(p.variants).map(v => ({ id: p.id, ...v })));
  const items = order.items.filter(item => item.fulfillmentProvider !== 'supplier');
  return items.length > 0 && items.every(item => {
    const matches = all.filter(v => v.qikinkSku === item.sku);
    return /^v-[A-Za-z0-9_-]{1,126}$/.test(item.sku) && matches.length === 1 &&
      matches[0].id === item.productId && matches[0].size === item.size && matches[0].inStock;
  });
}

export function commerceMetrics(orders: Order[]) {
  const paid = orders.filter(o => !o.isTest && o.paymentProvider === 'razorpay' && o.paymentStatus === 'paid');
  const sum = (items: Order[]) => items.reduce((n, o) => n + o.totalInr, 0);
  const costed = paid.filter(o => o.finance != null);
  const knownCosts = costed.reduce((n, o) => n + o.finance!.fulfillmentCostInr + o.finance!.paymentFeeInr + o.finance!.refundInr + o.finance!.otherCostInr, 0);
  return { totalRevenueInr: sum(paid), deliveredRevenueInr: sum(paid.filter(o => o.status === 'delivered')),
    knownCostsInr: knownCosts, recordedContributionInr: sum(costed) - knownCosts,
    costedOrders: costed.length, paidOrders: paid.length };
}

export function publicAnalytics(env: OperationsEnv) {
  return { ga4: /^G-[A-Z0-9]{5,20}$/.test(env.GA4_MEASUREMENT_ID || '') ? env.GA4_MEASUREMENT_ID : null,
    meta: /^\d{5,25}$/.test(env.META_PIXEL_ID || '') ? env.META_PIXEL_ID : null };
}

// A durable claim prevents repeat emails after an ambiguous provider result. Review
// failures manually rather than risk sending the customer multiple confirmations.
export async function sendOrderEmail(env: OperationsEnv, order: Order): Promise<void> {
  if (!env.RESEND_API_KEY || !env.ORDER_EMAIL_FROM || !order.paidAt || !order.shippingAddress.email) return;
  const claimed = await env.DB.prepare("INSERT OR IGNORE INTO order_email_delivery (order_id, state, updated_at) VALUES (?, 'sending', ?)")
    .bind(order.id, new Date().toISOString()).run();
  if (claimed.meta.changes !== 1) return;
  let state = 'review';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json',
        'Idempotency-Key': 'bagabay-confirmation-' + order.id },
      body: JSON.stringify({ from: env.ORDER_EMAIL_FROM, to: [order.shippingAddress.email],
        subject: 'BagaBay order confirmed #' + order.orderNumber,
        text: ['Thank you for shopping with BagaBay. Your online payment has been confirmed.',
          'Order: ' + order.orderNumber,
          ...order.items.map(i => i.title + ' (' + i.size + ') × ' + i.quantity),
          'Amount paid: INR ' + order.totalInr, 'Track your order with your order number and checkout email or mobile number: https://bagabay.com/contact-us#track-order',
          'For assistance, contact hello@bagabay.com.'].join('\n') }),
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) state = 'sent';
  } catch { /* uncertain: leave for review */ }
  await env.DB.prepare("UPDATE order_email_delivery SET state = ?, updated_at = ? WHERE order_id = ?")
    .bind(state, new Date().toISOString(), order.id).run();
}
