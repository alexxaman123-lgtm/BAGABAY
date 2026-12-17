import { canvas3q } from '../utils/mockups';
import { displayName } from '../catalog/editorial';
import { estimatedDelivery } from '../utils/delivery';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { CheckCircle2, Lock, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Order, PrintSizeKey, Product, ShippingAddress } from '../types/commerce';
import { calculateOrderTotals, DISCOUNT_TIERS, formatInr, PRINT_SIZE_SPECS, validateShippingAddress } from '../utils/commerceRules';
import { sanitizeEmail, sanitizePhone, sanitizePinCode, sanitizeText } from '../utils/sanitize';
import { analyticsPurchase } from '../utils/analytics';
import { payWithRazorpay, type RazorpayCheckout } from '../utils/razorpay';
import { ArtworkImage } from './ArtworkImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  /** Opened from "Buy now": the first delivery field takes focus. */
  startAtCheckout?: boolean;
  cart: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (productId: string, size: PrintSizeKey, delta: number) => void;
  onChangeSize: (productId: string, oldSize: PrintSizeKey, newSize: PrintSizeKey) => void;
  onRemoveItem: (productId: string, size: PrintSizeKey) => void;
  onOrderPlaced: (order: Order) => void;
}

interface Details { name: string; phone: string; email: string; address: string; city: string; state: string; zip: string }
const EMPTY: Details = { name: '', phone: '', email: '', address: '', city: '', state: '', zip: '' };

/** UPI apps Razorpay Checkout offers for INR orders. */
function PaymentMethodBadges() {
  return (
    <span className="pay-badges" aria-hidden="true">
      <img src="/assets/pay/phonepe.png" alt="" width="26" height="26" decoding="async" />
      <img src="/assets/pay/gpay.png" alt="" width="26" height="26" decoding="async" />
      <img src="/assets/pay/paytm.png" alt="" width="26" height="26" decoding="async" />
    </span>
  );
}

/** "Aarav Mehta" becomes first and last name. One word alone is not enough for the courier label. */
function splitName(full: string): { firstName: string; lastName: string } {
  const [firstName = '', ...rest] = sanitizeText(full, 120).split(/\s+/);
  return { firstName, lastName: rest.join(' ') };
}

/**
 * The cart and the checkout are one screen: what is in the cart, where it goes, and the button that pays for it.
 * Totals come from the same rules as the server, which recalculates them before taking payment.
 */
export function CartCheckoutDrawer({ open, startAtCheckout = false, cart, products, onClose, onUpdateQty, onRemoveItem, onOrderPlaced }: CartCheckoutDrawerProps) {
  const [details, setDetails] = useState<Details>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const requestRef = useRef<{ body: string; key: string } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const firstField = useRef<HTMLInputElement | null>(null);

  const handleClose = () => {
    if (submitting) return;
    setConfirmedOrder(null);
    setError(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submitting) handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting]);

  useGSAP(() => {
    if (!open || !panelRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(panelRef.current, { xPercent: 100 }, { xPercent: 0, duration: 0.38, ease: 'power3.out', clearProps: 'transform' });
  }, { dependencies: [open] });

  // Whether payments are switched on is checked quietly while the cart opens, never as a step of its own.
  useEffect(() => {
    if (!open) return;
    let current = true;
    setAvailable(null);
    fetch('/api/checkout/status')
      .then(async response => { const status = await response.json() as { enabled?: boolean; mode?: string }; if (current) setAvailable(response.ok && status.enabled === true && status.mode === 'live'); })
      .catch(() => { if (current) setAvailable(null); });
    return () => { current = false; };
  }, [open]);

  useEffect(() => {
    if (open && startAtCheckout) requestAnimationFrame(() => firstField.current?.focus({ preventScroll: true }));
  }, [open, startAtCheckout]);

  let breakdown = null;
  if (cart.length > 0) {
    try { breakdown = calculateOrderTotals(cart, products); } catch { breakdown = null; }
  }
  const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const productMap = new Map(products.map((p) => [p.id, p]));
  const subtotal = breakdown?.subtotalInr ?? 0;
  const nextTier = DISCOUNT_TIERS.find((t) => subtotal < t.thresholdInr) ?? null;
  const set = (key: keyof Details) => (e: { target: { value: string } }) => setDetails(d => ({ ...d, [key]: e.target.value }));

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || !breakdown) return;
    setError(null);
    if (available === false) { setError('Online ordering is temporarily unavailable.'); return; }
    const { firstName, lastName } = splitName(details.name);
    if (firstName.length < 2) { setError('Please enter your full name.'); return; }
    if (!lastName) { setError('Please enter your first and last name.'); return; }
    const shippingAddress: ShippingAddress = {
      firstName: sanitizeText(firstName, 60),
      lastName: sanitizeText(lastName, 60),
      email: sanitizeEmail(details.email),
      phone: sanitizePhone(details.phone),
      address1: sanitizeText(details.address, 160),
      address2: '',
      city: sanitizeText(details.city, 80),
      province: sanitizeText(details.state, 80),
      zip: sanitizePinCode(details.zip),
      countryCode: 'IN',
    };
    const invalid = validateShippingAddress(shippingAddress);
    if (invalid) { setError(invalid); return; }

    const body = JSON.stringify({ items: cart, shippingAddress, gateway: 'Prepaid' });
    if (requestRef.current?.body !== body) requestRef.current = { body, key: crypto.randomUUID() };
    const requestKey = requestRef.current.key;
    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestKey }, body });
      const data = (await response.json()) as { order?: Order; checkout?: RazorpayCheckout; error?: string };
      if (!response.ok || (!data.order && !data.checkout)) { setError(data.error || 'Could not place order. Please review your details.'); return; }
      const order = data.order ?? await payWithRazorpay(data.checkout!, shippingAddress, requestKey);
      requestRef.current = null;
      void analyticsPurchase(order);
      setConfirmedOrder(order);
      setDetails(EMPTY);
      onOrderPlaced(order);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not complete your payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // All hooks are above this line: returning early before them broke the hook order (React error #310, blank screen).
  if (!open) return null;
  const variantOf = (item: { size: PrintSizeKey; variantLabel?: string }) => item.variantLabel ?? PRINT_SIZE_SPECS[item.size]?.label ?? item.size;
  const empty = !confirmedOrder && (!breakdown || breakdown.items.length === 0);

  return (
    <div className="co" role="dialog" aria-modal="true" aria-label="Shopping cart and checkout" onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
      <div ref={panelRef} className="co-panel">
        <header className="co-head">
          <h2>{confirmedOrder ? 'Order confirmed' : `Your cart (${totalUnits})`}</h2>
          <button type="button" onClick={handleClose} aria-label="Close cart drawer"><X size={20} /></button>
        </header>

        {confirmedOrder ? (
          <div className="co-body co-done">
            <CheckCircle2 size={40} aria-hidden="true" />
            <p className="co-kicker">Payment received</p>
            <h3>Order #{confirmedOrder.orderNumber}</h3>
            <p>{'Thank you, ' + confirmedOrder.shippingAddress.firstName + '! Your payment is confirmed and your order is saved.'}</p>
            <ul className="co-lines">
              {confirmedOrder.items.map((item) => (
                <li key={`${item.productId}-${item.size}`}><span>{item.title}<small>{variantOf(item)} × {item.quantity}</small></span><strong>{formatInr(item.lineTotalInr)}</strong></li>
              ))}
            </ul>
            <p className="co-sum"><span>Total paid</span><strong>{formatInr(confirmedOrder.totalInr)}</strong></p>
            <button type="button" className="co-pay" onClick={handleClose}>Continue browsing</button>
          </div>
        ) : empty ? (
          <div className="co-body co-empty">
            <ShoppingBag size={30} aria-hidden="true" />
            <h3>Your cart is empty</h3>
            <p>Choose a size on any canvas to add it here.</p>
            <button type="button" className="co-pay" onClick={handleClose}>Browse canvases</button>
          </div>
        ) : breakdown && (
          <>
            <form id="checkout-form" className="co-body" autoComplete="on" onSubmit={handlePlaceOrder} noValidate>
              <ul className="co-items">
                {breakdown.items.map((item) => {
                  const prod = productMap.get(item.productId);
                  const discounted = Math.round(item.lineTotalInr * (1 - breakdown.discountRate));
                  return (
                    <li key={`${item.productId}-${item.size}`}>
                      <ArtworkImage src={canvas3q(item.imageUrl)} alt={item.title} category={prod?.category} className="co-thumb" />
                      <div className="co-item">
                        <div className="co-item-top">
                          <div><h3>{prod ? displayName(prod) : item.title}</h3><p>{variantOf(item)}</p></div>
                          <p className="co-price">{formatInr(breakdown.discountRate > 0 ? discounted : item.lineTotalInr)}{breakdown.discountRate > 0 && <s>{formatInr(item.lineTotalInr)}</s>}</p>
                        </div>
                        <div className="co-qty">
                          <span role="group" aria-label={`Quantity of ${item.title}`}>
                            <button type="button" onClick={() => onUpdateQty(item.productId, item.size, -1)} aria-label={`Decrease quantity for ${item.title}`}><Minus size={13} /></button>
                            <output>{item.quantity}</output>
                            <button type="button" onClick={() => onUpdateQty(item.productId, item.size, 1)} aria-label={`Increase quantity for ${item.title}`}><Plus size={13} /></button>
                          </span>
                          <button type="button" className="co-remove" onClick={() => onRemoveItem(item.productId, item.size)} aria-label={`Remove ${item.title} (${variantOf(item)})`}><Trash2 size={14} /> Remove</button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {nextTier && <p className="co-hint">Add {formatInr(nextTier.thresholdInr - subtotal)} more for {nextTier.label}, applied on its own.</p>}

              <fieldset className="co-fields">
                <legend>Delivery details</legend>
                <label className="co-wide">Full name<input ref={firstField} name="name" autoComplete="name" autoCapitalize="words" required maxLength={120} value={details.name} onChange={set('name')} placeholder="Aarav Mehta" /></label>
                <label>Mobile<input name="tel" type="tel" autoComplete="tel" inputMode="tel" required maxLength={20} value={details.phone} onChange={set('phone')} placeholder="98765 43210" /></label>
                <label>Email<input name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required maxLength={120} value={details.email} onChange={set('email')} placeholder="you@example.in" /></label>
                <label className="co-wide">Address<input name="street-address" autoComplete="street-address" autoCapitalize="words" required maxLength={160} value={details.address} onChange={set('address')} placeholder="House no., building, street, area" /></label>
                <label>PIN code<input name="postal-code" autoComplete="postal-code" inputMode="numeric" required maxLength={8} value={details.zip} onChange={set('zip')} placeholder="400050" /></label>
                <label>City<input name="address-level2" autoComplete="address-level2" autoCapitalize="words" required maxLength={80} value={details.city} onChange={set('city')} placeholder="Mumbai" /></label>
                <label className="co-wide">State<input name="address-level1" autoComplete="address-level1" autoCapitalize="words" required maxLength={80} value={details.state} onChange={set('state')} placeholder="Maharashtra" /></label>
              </fieldset>
            </form>

            <footer className="co-foot">
              <dl className="co-totals">
                <div><dt>Subtotal</dt><dd>{formatInr(breakdown.subtotalInr)}</dd></div>
                {breakdown.discountInr > 0 && <div><dt>Discount ({breakdown.discountTierLabel})</dt><dd>−{formatInr(breakdown.discountInr)}</dd></div>}
                <div><dt>Delivery · by {estimatedDelivery().label}</dt><dd>Included</dd></div>
                <div className="co-total"><dt>Total</dt><dd>{formatInr(breakdown.totalInr)}</dd></div>
              </dl>
              {(error || available === false) && <p role="alert" className="co-error">{error ?? 'Online ordering is temporarily unavailable.'}</p>}
              <button type="submit" form="checkout-form" className="co-pay" disabled={submitting || available === false}>
                <span>{submitting ? 'Processing payment…' : `Pay ${formatInr(breakdown.totalInr)}`}</span>
                <PaymentMethodBadges />
              </button>
              <p className="co-secure"><Lock size={12} aria-hidden="true" /> Secure payment by Razorpay · UPI, cards, net banking</p>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
