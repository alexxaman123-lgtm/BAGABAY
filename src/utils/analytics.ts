import type { Order } from '../types/commerce';

type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; fbq?: ((...args: unknown[]) => void) & { queue?: unknown[][]; callMethod?: (...args: unknown[]) => void; push?: unknown; loaded?: boolean; version?: string }; _fbq?: unknown };
type Config = { ga4?: string | null; meta?: string | null };
const KEY = 'bb-analytics-consent-v1';
let config: Config = {};
let starting: Promise<void> | undefined;
let lastPath = '';
const w = () => window as AnalyticsWindow;
export function analyticsChoice(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
export function setAnalyticsChoice(value: 'yes' | 'no') { try { localStorage.setItem(KEY, value); } catch { /* unavailable */ } }
function script(src: string) { const node = document.createElement('script'); node.async = true; node.src = src; document.head.appendChild(node); }
export function startAnalytics(): Promise<void> {
  if (analyticsChoice() !== 'yes') return Promise.resolve();
  if (starting) return starting;
  starting = (async () => {
    const response = await fetch('/api/analytics/config');
    if (!response.ok || analyticsChoice() !== 'yes') return;
    config = await response.json() as Config;
    const a = w();
    if (config.ga4) {
      a.dataLayer = a.dataLayer || [];
      a.gtag = function () { a.dataLayer!.push(arguments); };
      a.gtag('js', new Date());
      a.gtag('config', config.ga4, { send_page_view: false, allow_google_signals: false });
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(config.ga4));
    }
    if (config.meta) {
      const fbq = function (...args: unknown[]) { if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue!.push(args); } as NonNullable<AnalyticsWindow['fbq']>;
      fbq.queue = []; fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0';
      a.fbq = fbq; a._fbq = fbq; fbq('init', config.meta);
      script('https://connect.facebook.net/en_US/fbevents.js');
    }
  })().catch(() => { starting = undefined; });
  return starting;
}
export async function analyticsPage() {
  if (analyticsChoice() !== 'yes') return;
  await startAnalytics();
  const path = window.location.pathname;
  if (analyticsChoice() !== 'yes' || path.startsWith('/admin') || lastPath === path) return;
  lastPath = path;
  w().gtag?.('event', 'page_view', { page_location: location.origin + path, page_path: path });
  w().fbq?.('track', 'PageView');
}
export async function analyticsPurchase(order: Order) {
  if (analyticsChoice() !== 'yes' || order.isTest || order.paymentStatus !== 'paid' || !order.razorpayPaymentId) return;
  await startAnalytics();
  if (analyticsChoice() !== 'yes' || (!config.ga4 && !config.meta)) return;
  const key = 'bb-purchase-' + order.id;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { return; }
  const items = order.items.map(i => ({ item_id: i.productId + ':' + i.size, item_name: i.title, price: i.unitPriceInr, quantity: i.quantity }));
  w().gtag?.('event', 'purchase', { transaction_id: order.orderNumber, currency: 'INR', value: order.totalInr, items });
  w().fbq?.('track', 'Purchase', { currency: 'INR', value: order.totalInr, content_ids: items.map(i => i.item_id), content_type: 'product' }, { eventID: order.id });
}
