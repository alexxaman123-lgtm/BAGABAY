import type {
  CartItem,
  CustomerSummary,
  Order,
  OrderLineItem,
  Product,
  QikinkOrderPayload,
  ShippingAddress,
} from '../types/commerce';
import {
  sanitizeEmail,
  sanitizePhone,
  sanitizePinCode,
  sanitizeText,
  validateSafeImageUrl as validateSafeImageUrlStrict,
} from './sanitize';
import { DEFAULT_PRICING, defaultSku, type PricingRules } from '../catalog/pricing';
import { evaluateCoupon, type Coupon, type CouponLine } from '../catalog/coupons';

export const PRINT_SIZE_SPECS: Record<
  string,
  {
    label: string;
    shortLabel: string;
    dimensionsCm: string;
    bestFor: string;
    defaultPriceInr: number;
  }
> = {
  '8x12': {
    label: '8×12 in',
    shortLabel: '8×12"',
    dimensionsCm: '20.3 × 30.5 cm',
    bestFor: 'Desk altar, shelf ledge, or duo gallery stack',
    defaultPriceInr: 599,
  },
  '16x20': {
    label: '16×20 in',
    shortLabel: '16×20"',
    dimensionsCm: '40.6 × 50.8 cm',
    bestFor: 'Bedroom focal wall & studio backdrops',
    defaultPriceInr: 1299,
  },
  '20x30': {
    label: '20×30 in',
    shortLabel: '20×30"',
    dimensionsCm: '50.8 × 76.2 cm',
    bestFor: 'Living room statement collector centerpiece',
    defaultPriceInr: 1999,
  },
};

export interface ShippingRules {
  /** Charge per order, rupees. 0 means delivery is always included in the price. */
  chargeInr: number;
  /** Orders at or above this (after discount) ship free. 0 means no threshold. */
  freeAboveInr: number;
}
export const DEFAULT_SHIPPING: ShippingRules = { chargeInr: 0, freeAboveInr: 0 };
export function shippingFor(rules: ShippingRules, payableInr: number): number {
  if (rules.chargeInr <= 0) return 0;
  return rules.freeAboveInr > 0 && payableInr >= rules.freeAboveInr ? 0 : rules.chargeInr;
}

export interface OrderPricingBreakdown {
  items: OrderLineItem[];
  subtotalInr: number;
  discountInr: number;
  couponCode?: string;
  shippingInr: number;
  totalInr: number;
}

export interface PricingContext {
  rules?: PricingRules;
  /** The coupon the customer chose, already looked up. Invalid for this bag means an error. */
  coupon?: Coupon | null;
  shipping?: ShippingRules;
  now?: Date;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export const MAX_CART_LINE_ITEMS = 25;
export const MAX_ITEM_QUANTITY = 20;

/** Reads a bag against the live catalogue. Throws, in words a customer can act on, for anything that cannot be bought. */
export function cartLines(cartItems: CartItem[], products: Product[]): CouponLine[] {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new Error('Order must include at least one artwork');
  }
  if (cartItems.length > MAX_CART_LINE_ITEMS) {
    throw new Error(`Orders are limited to ${MAX_CART_LINE_ITEMS} line items per checkout.`);
  }
  const productMap = new Map(products.map((p) => [p.id, p]));
  return cartItems.map(entry => {
    if (
      !entry ||
      typeof entry.productId !== 'string' ||
      !Number.isInteger(entry.quantity) ||
      entry.quantity <= 0 ||
      entry.quantity > MAX_ITEM_QUANTITY
    ) {
      throw new Error(`Invalid quantity for product (allowed: 1–${MAX_ITEM_QUANTITY}).`);
    }
    const product = productMap.get(entry.productId);
    if (!product || product.status !== 'active') {
      throw new Error('Selected artwork is currently unavailable.');
    }
    const variant = product.variants[entry.size];
    if (!variant || !variant.inStock) {
      throw new Error(`Size ${entry.size} is unavailable for ${product.title}`);
    }
    return { product, key: entry.size, unitPriceInr: variant.priceInr, quantity: entry.quantity };
  });
}

export function calculateOrderTotals(
  cartItems: CartItem[],
  products: Product[],
  context: PricingContext = {}
): OrderPricingBreakdown {
  const lines = cartLines(cartItems, products);
  const rules = context.rules ?? DEFAULT_PRICING;
  const result = context.coupon ? evaluateCoupon(context.coupon, lines, rules, context.now) : null;
  if (result && !result.ok) throw new Error(result.reason || 'This code cannot be used on this order.');
  const items: OrderLineItem[] = lines.map(({ product, key, unitPriceInr, quantity }, i) => {
    const variant = product.variants[key];
    return {
      productId: product.id,
      title: product.title,
      size: key as OrderLineItem['size'],
      sku: variant.qikinkSku,
      internalSku: variant.sku || defaultSku(product.id, key),
      variantLabel: variant.label,
      fulfillmentProvider: variant.fulfillmentProvider ?? 'qikink',
      unitPriceInr,
      quantity,
      lineTotalInr: unitPriceInr * quantity,
      discountInr: result?.perLine[i] ?? 0,
      imageUrl: product.imageUrl,
    };
  });
  const subtotalInr = items.reduce((sum, item) => sum + item.lineTotalInr, 0);
  const discountInr = result?.discountInr ?? 0;
  const shippingInr = shippingFor(context.shipping ?? DEFAULT_SHIPPING, subtotalInr - discountInr);
  return {
    items,
    subtotalInr,
    discountInr,
    couponCode: result ? context.coupon!.code : undefined,
    shippingInr,
    totalInr: subtotalInr - discountInr + shippingInr,
  };
}

/**
 * Generates a Qikink-compliant order_number (strictly <= 15 chars).
 * Format: BB + YYMMDD + 4-digit sequence (12 chars total).
 */
export function generateQikinkOrderNumber(sequence: number, now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const seq = String(Math.abs(sequence) % 10000).padStart(4, '0');
  const orderNumber = `BB${yy}${mm}${dd}${seq}`;
  return orderNumber.slice(0, 15);
}

/**
 * Builds the exact JSON payload required by Qikink Open API v1 (/api/order/create).
 * Enforces string types for quantity, price, and total_order_value and <= 15 char order_number.
 */
export function buildQikinkOrderPayload(
  order: Order,
  env: 'live'
): QikinkOrderPayload {
  const sanitizedOrderNumber = order.orderNumber.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 15);
  const items = order.items.filter(item => item.fulfillmentProvider !== 'supplier');
  const qikinkSubtotal = items.reduce((sum, item) => sum + item.lineTotalInr, 0);
  const value = items.length === order.items.length ? order.totalInr
    : Math.round(order.totalInr * qikinkSubtotal / order.subtotalInr);
  return {
    order_number: sanitizedOrderNumber,
    qikink_shipping: '1',
    gateway: order.gateway,
    total_order_value: String(value),
    line_items: items.map((item) => ({
      search_from_my_products: 1,
      sku: item.sku,
      quantity: String(item.quantity),
      price: String(Math.round(item.unitPriceInr)),
    })),
    shipping_address: {
      first_name: order.shippingAddress.firstName.trim(),
      last_name: order.shippingAddress.lastName.trim(),
      address1: order.shippingAddress.address1.trim(),
      address2: order.shippingAddress.address2.trim(),
      phone: order.shippingAddress.phone.replace(/\D/g, '').slice(-10),
      email: order.shippingAddress.email.trim().toLowerCase(),
      city: order.shippingAddress.city.trim(),
      zip: order.shippingAddress.zip.replace(/\D/g, '').slice(0, 6),
      province: order.shippingAddress.province.trim(),
      country_code: order.shippingAddress.countryCode || 'IN',
    },
  };
}

export function validateShippingAddress(addr: Partial<ShippingAddress>): string | null {
  const firstName = sanitizeText(addr.firstName, 60);
  if (firstName.length < 2) {
    return 'Please enter a valid first name (2–60 characters).';
  }
  const lastName = sanitizeText(addr.lastName, 60);
  if (lastName.length < 1) {
    return 'Please enter a valid last name (1–60 characters).';
  }
  const email = sanitizeEmail(addr.email);
  if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return 'Please enter a valid email address.';
  }
  const rawDigits = typeof addr.phone === 'string' ? addr.phone.replace(/\D/g, '') : '';
  if (rawDigits.length < 10 || rawDigits.length > 13 || sanitizePhone(addr.phone).length !== 10) {
    return 'Please enter a valid 10-digit mobile number.';
  }
  const address1 = sanitizeText(addr.address1, 160);
  if (address1.length < 5) {
    return 'Please enter a complete street address (5–160 characters).';
  }
  const address2 = sanitizeText(addr.address2 || '', 120);
  if (typeof addr.address2 === 'string' && addr.address2.trim().length > 120) {
    return 'Landmark or locality must be 120 characters or fewer.';
  }
  if (address2.length > 120) {
    return 'Landmark or locality must be 120 characters or fewer.';
  }
  const city = sanitizeText(addr.city, 80);
  if (city.length < 2) {
    return 'Please enter a valid city name.';
  }
  const province = sanitizeText(addr.province, 80);
  if (province.length < 2) {
    return 'Please enter a valid state or province.';
  }
  const zipDigits = sanitizePinCode(addr.zip);
  if (zipDigits.length !== 6) {
    return 'Please enter a valid 6-digit Indian PIN code.';
  }
  return null;
}

/**
 * Validates product image URLs to prevent XSS (blocks javascript:, data:, vbscript:),
 * path traversal, and internal/loopback host references.
 */
export function validateSafeImageUrl(url: string): boolean {
  return validateSafeImageUrlStrict(url);
}

export function aggregateCustomersFromOrders(orders: Order[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const order of orders) {
    const key = order.shippingAddress.email.trim().toLowerCase();
    const existing = map.get(key);
    const fullName = `${order.shippingAddress.firstName} ${order.shippingAddress.lastName}`.trim();

    if (!existing) {
      map.set(key, {
        email: key,
        name: fullName,
        phone: order.shippingAddress.phone,
        city: order.shippingAddress.city,
        province: order.shippingAddress.province,
        ordersCount: 1,
        totalSpentInr: order.totalInr,
        lastOrderAt: order.createdAt,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpentInr += order.totalInr;
      if (order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
        existing.city = order.shippingAddress.city;
        existing.province = order.shippingAddress.province;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalSpentInr - a.totalSpentInr);
}
