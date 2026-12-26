import type { Order, Product } from '../src/types/commerce';

// Use the same projection for initial HTML and subsequent API refreshes.
// The full variants (supplier codes, costs and price floors) stay server-side.
export function publicCatalog(products: Product[]) {
  return products.filter(p => p.status === 'active').map(p => ({
    ...p,
    variants: Object.fromEntries(Object.entries(p.variants).map(([key, v]) => [key, {
      size: v.size, label: v.label, dimensionsCm: v.dimensionsCm, priceInr: v.priceInr, ...(v.mrpInr && { mrpInr: v.mrpInr }), inStock: v.inStock,
    }])),
  }));
}

export function publicReceipt(order: Order) {
  const { id, orderNumber, createdAt, gateway, status, subtotalInr, shippingInr, discountInr, totalInr,
    couponCode, isTest, paymentStatus, paymentProvider, razorpayPaymentId, paidAt } = order;
  return {
    id, orderNumber, createdAt, gateway, status, subtotalInr, shippingInr, discountInr, totalInr,
    couponCode, isTest, paymentStatus, paymentProvider, razorpayPaymentId, paidAt,
    shippingAddress: { firstName: order.shippingAddress.firstName },
    items: order.items.map(({ productId, title, size, variantLabel, unitPriceInr, quantity, lineTotalInr, imageUrl, discountInr }) =>
      ({ productId, title, size, variantLabel, unitPriceInr, quantity, lineTotalInr, imageUrl, discountInr })),
  };
}
