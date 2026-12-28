import type { AdminNotification, CustomerSummary, Order, Product, QikinkStatusSummary } from '../types/commerce';

/** A checkout that was started but has no confirmed payment. Carries no customer details. */
export interface OpenPayment {
  id: string; orderNumber: string; createdAt: string; state: 'creating' | 'pending' | 'review';
  live: boolean; totalInr: number; razorpayOrderId: string | null;
  items: { title: string; size: string; quantity: number; imageUrl: string }[];
}
export interface Dashboard {
  customerSyncPending?: boolean; customerSyncError?: boolean;
  products: Product[]; orders: Order[]; notifications: AdminNotification[]; customers: CustomerSummary[];
  qikink: QikinkStatusSummary; paymentsLive: boolean; openPayments?: OpenPayment[];
  metrics: { unreadNotifications: number };
}
export type Section = 'integrations' | 'overview' | 'orders' | 'products' | 'studio' | 'collections' | 'customers' | 'fulfilment' | 'payments' | 'analytics' | 'content' | 'seo' | 'media' | 'settings' | 'pricing' | 'coupons' | 'website' | 'history';
/** What every section can ask the shell to do. */
export interface Desk {
  data: Dashboard;
  go: (section: Section, search?: string) => void;
  openOrder: (id: string) => void;
  editProduct: (product: Product | null) => void;
  refresh: () => Promise<void>;
  /** A signed-in request. Resolves with the message to show, never throws. */
  send: <T = unknown>(path: string, method: string, body?: unknown, signal?: AbortSignal) => Promise<{ ok: boolean; data: T & { error?: string; message?: string } }>;
  say: (text: string, ok?: boolean) => void;
}
