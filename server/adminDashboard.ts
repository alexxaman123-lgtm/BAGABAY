import { createHash } from 'node:crypto';
import type { Order } from '../src/types/commerce';

// Keep the list compatible with search, customer grouping and regional reports.
// Never alter the persisted order used by the print and shipping integrations.
export function dashboardOrder(order: Order): Order {
  const { firstName, lastName, city, province, countryCode, phone, email } = order.shippingAddress;
  return {
    ...order,
    shippingAddress: { firstName, lastName, city, province, countryCode, phone, email, address1: '', address2: '', zip: '' },
  };
}

export function deliveryDetails(order: Order) {
  const { address1, address2, zip } = order.shippingAddress;
  return { orderId: order.id, address1, address2, zip };
}

// Only called after the regular session check. The client retains the validator
// in memory alongside the open view. No response cache stores customer records.
export function dashboardReply(value: unknown, previous?: string | null) {
  const body = JSON.stringify(value);
  const etag = 'W/"' + createHash('sha256').update(body).digest('hex') + '"';
  const headers = {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Vary': 'Authorization, Cookie',
    'ETag': etag,
  };
  if (previous === etag) return { status: 304, body: null, headers };
  return { status: 200, body, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } };
}
