export type CanvasSize = '8x12' | '16x20' | '18x18' | '24x24' | '36x36' | '20x30' | '24x36';
export type CanvasFrame = 'stretched' | 'box' | 'floater';
export type FrameColour = 'black' | 'gold';
export type CanvasFamily = 'square' | 'portrait' | 'landscape';
/** The bare dimension identifies stretched canvas, including historical sizes. */
export type PrintSizeKey = '8x12' | '16x20' | CanvasSize | `${CanvasSize}-${Exclude<CanvasFrame, 'stretched'>}-${FrameColour}`;

export type ZodiacCategory =
  | 'Astrological Artworks'
  | 'Religious Artworks'
  | 'God Artworks';

export type FulfillmentProvider = 'qikink' | 'supplier';

export interface SizeVariant {
  fulfillmentProvider?: FulfillmentProvider;
  size: PrintSizeKey;
  label: string;
  dimensionsCm: string;
  priceInr: number;
  qikinkSku: string;
  inStock: boolean;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  zodiacSign: string;
  category: ZodiacCategory;
  description: string;
  paperSpec: string;
  imageUrl: string;
  studioAngleUrl?: string;
  studioCloseupUrl?: string;
  roomMockupUrl?: string;
  roomMockup2Url?: string;
  isInHouseExclusive: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isHotSelling: boolean;
  status: 'active' | 'draft';
  canvasFamily?: CanvasFamily;
  variants: Record<string, SizeVariant>;
  createdAt: string;
  /** Set when the product is saved in admin; the sitemap's lastmod for its page. */
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  size: PrintSizeKey;
  quantity: number;
}

export interface ShippingAddress {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  city: string;
  province: string;
  zip: string;
  countryCode: string;
}

export interface OrderLineItem {
  productId: string;
  title: string;
  size: PrintSizeKey;
  sku: string;
  fulfillmentProvider?: FulfillmentProvider;
  variantLabel?: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
  imageUrl: string;
}

export type OrderStatus =
  | 'pending'
  | 'synced_to_qikink'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type QikinkSyncState = 'not_synced' | 'synced_live' | 'synced_sandbox' | 'simulated' | 'failed';

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  gateway: 'Prepaid' | 'COD';
  status: OrderStatus;
  items: OrderLineItem[];
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  shippingAddress: ShippingAddress;
  isTest?: boolean;
  paymentProvider?: 'razorpay';
  paymentStatus?: 'pending' | 'paid';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paidAt?: string;
  qikinkSyncState: QikinkSyncState;
  qikinkOrderId?: string;
  qikinkLastResponse?: string;
  qikinkSyncedAt?: string;
  shipment?: { carrier: string; trackingNumber: string };
  finance?: { fulfillmentCostInr: number; paymentFeeInr: number; refundInr: number; otherCostInr: number };
}

export interface AdminNotification {
  id: string;
  type: 'new_order' | 'qikink_sync' | 'qikink_error';
  title: string;
  message: string;
  orderId?: string;
  orderNumber?: string;
  createdAt: string;
  read: boolean;
}

export interface CustomerSummary {
  email: string;
  name: string;
  phone: string;
  city: string;
  province: string;
  ordersCount: number;
  totalSpentInr: number;
  lastOrderAt: string;
}

export interface QikinkStatusSummary {
  configured: boolean;
  env: 'live';
  baseUrl: string;
  clientIdMasked: string;
  autoSyncEnabled: boolean;
}

export interface QikinkOrderPayload {
  order_number: string;
  qikink_shipping: string;
  gateway: 'Prepaid' | 'COD';
  total_order_value: string;
  line_items: Array<{
    search_from_my_products: number;
    sku: string;
    quantity: string;
    price: string;
    print_type_id?: number;
    designs?: Array<{
      design_code: string;
      width_inches: string;
      height_inches: string;
      placement_sku: string;
      design_link: string;
      mockup_link: string;
    }>;
  }>;
  shipping_address: {
    first_name: string;
    last_name: string;
    address1: string;
    address2: string;
    phone: string;
    email: string;
    city: string;
    zip: string;
    province: string;
    country_code: string;
  };
}

