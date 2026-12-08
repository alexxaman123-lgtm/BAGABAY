import type { Order, ShippingAddress } from '../types/commerce';

export interface RazorpayCheckout {
  id: string;
  razorpayOrderId: string;
  keyId: string;
  amount: number;
  currency: string;
  mode: 'live';
}

interface PaymentResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (result: PaymentResult) => void;
  modal: { ondismiss: () => void; confirm_close: boolean };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open(): void };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => {
      script.remove();
      scriptPromise = null;
      reject(new Error('Payment checkout took too long to load. Please try again.'));
    }, 15000);
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timeout);
      if (window.Razorpay) resolve();
      else {
        scriptPromise = null;
        reject(new Error('Could not load the payment checkout.'));
      }
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      script.remove();
      scriptPromise = null;
      reject(new Error('Could not load Razorpay. Please check your connection and try again.'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function payWithRazorpay(
  checkout: RazorpayCheckout,
  address: ShippingAddress,
  requestKey: string,
): Promise<Order> {
  if (checkout.mode !== 'live' || !/^rzp_live_[A-Za-z0-9]+$/.test(checkout.keyId)) {
    throw new Error('Live payment checkout is not configured yet.');
  }
  await loadCheckout();
  const payment = await new Promise<PaymentResult>((resolve, reject) => {
    const Razorpay = window.Razorpay;
    if (!Razorpay) {
      reject(new Error('Payment checkout is unavailable.'));
      return;
    }
    const instance = new Razorpay({
      key: checkout.keyId,
      amount: checkout.amount,
      currency: checkout.currency,
      order_id: checkout.razorpayOrderId,
      name: 'BagaBay',
      description: 'Your BagaBay artwork order',
      prefill: {
        name: address.firstName + ' ' + address.lastName,
        email: address.email,
        contact: address.phone,
      },
      theme: { color: '#EF302B' },
      handler: resolve,
      modal: {
        confirm_close: true,
        ondismiss: () => reject(new Error('Payment was not completed. You can try again.')),
      },
    });
    instance.open();
  });

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestKey },
      body: JSON.stringify({ checkoutId: checkout.id, ...payment }),
    });
    const data = await response.json() as { paid?: boolean; order?: Order; pending?: boolean; error?: string };
    if (response.ok && data.paid && data.order) return data.order;
    if (response.status !== 202 || !data.pending) {
      throw new Error(data.error || 'Could not confirm your payment. Please try again.');
    }
    if (attempt < 2) await new Promise(resolve => window.setTimeout(resolve, 1800));
  }
  throw new Error('Your payment is still processing. Wait a moment, then press Pay Now to check again.');
}
