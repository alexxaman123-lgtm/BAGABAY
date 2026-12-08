import { canvas3q } from '../utils/mockups';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ArrowLeft,
  BadgePercent,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { CartItem, Order, PrintSizeKey, Product, ShippingAddress } from '../types/commerce';
import {
  calculateOrderTotals,
  DISCOUNT_TIERS,
  FLAT_SHIPPING_INR,
  formatInr,
  FREE_SHIPPING_THRESHOLD_INR,
  PRINT_SIZE_SPECS,
  validateShippingAddress,
} from '../utils/commerceRules';
import {
  sanitizeEmail,
  sanitizePhone,
  sanitizePinCode,
  sanitizeText,
} from '../utils/sanitize';
import { payWithRazorpay, type RazorpayCheckout } from '../utils/razorpay';
import { ArtworkImage } from './ArtworkImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  startAtCheckout?: boolean;
  cart: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (productId: string, size: PrintSizeKey, delta: number) => void;
  onChangeSize: (productId: string, oldSize: PrintSizeKey, newSize: PrintSizeKey) => void;
  onRemoveItem: (productId: string, size: PrintSizeKey) => void;
  onOrderPlaced: (order: Order) => void;
}

const EMPTY_ADDRESS: ShippingAddress = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  address1: '',
  address2: '',
  city: '',
  province: '',
  zip: '',
  countryCode: 'IN',
};

function PaymentMethodBadges() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      <span className="w-6 h-6 rounded-full bg-[#F7F2E9] text-[#231F1C] text-[9px] font-extrabold inline-flex items-center justify-center shadow-sm">
        UPI
      </span>
      <span className="w-6 h-6 rounded-full bg-[#F7F2E9] text-[#5F259F] text-[10px] font-extrabold inline-flex items-center justify-center shadow-sm">
        Pe
      </span>
      <span className="w-6 h-6 rounded-full bg-[#F7F2E9] text-[#1A73E8] text-[10px] font-extrabold inline-flex items-center justify-center shadow-sm">
        G
      </span>
    </span>
  );
}

export function CartCheckoutDrawer({
  open,
  startAtCheckout = false,
  cart,
  products,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderPlaced,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [address, setAddress] = useState<ShippingAddress>(EMPTY_ADDRESS);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [savingsExpanded, setSavingsExpanded] = useState(false);
  const [totalsExpanded, setTotalsExpanded] = useState(false);

  const [checkingCheckout, setCheckingCheckout] = useState(false);
  const requestRef = useRef<{ body: string; key: string } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const handleClose = () => {
    if (submitting) return;
    setStep('bag');
    if (step === 'confirmed') setConfirmedOrder(null);
    setError(null);
    setCouponFeedback(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step, submitting]);

  useGSAP(
    () => {
      if (!open || !panelRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(
        panelRef.current,
        { xPercent: 100 },
        { xPercent: 0, duration: 0.38, ease: 'power3.out', clearProps: 'transform' }
      );
    },
    { dependencies: [open] }
  );

  let breakdown = null;
  if (cart.length > 0) {
    try {
      breakdown = calculateOrderTotals(cart, products);
    } catch {
      breakdown = null;
    }
  }

  const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Progressive 3-tier milestone calculations (₹999 -> 5%, ₹1499 -> 10%, ₹2500 -> 15%)
  const subtotal = breakdown?.subtotalInr ?? 0;
  const nextTier = DISCOUNT_TIERS.find((t) => subtotal < t.thresholdInr) ?? null;
  const maxThreshold = DISCOUNT_TIERS[DISCOUNT_TIERS.length - 1].thresholdInr;
  const progressPercent = Math.min(100, Math.max(0, (subtotal / maxThreshold) * 100));
  const shippingSaved =
    breakdown && breakdown.shippingInr === 0 && breakdown.subtotalInr >= FREE_SHIPPING_THRESHOLD_INR
      ? FLAT_SHIPPING_INR
      : 0;
  const totalSaved = (breakdown?.discountInr ?? 0) + shippingSaved;

  const handleApplyCoupon = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeText(couponInput, 24).toUpperCase();
    if (!cleaned) {
      setCouponFeedback('Enter a code or enjoy automatic tiered discounts above.');
      return;
    }
    setCouponFeedback('Automatic tiered savings (up to 15% OFF) are already applied — no code needed.');
    setCouponInput('');
  };

  const handleOpenCheckout = useCallback(async () => {
    setCheckingCheckout(true);
    setError(null);
    try {
      const response = await fetch('/api/checkout/status');
      const status = (await response.json()) as { enabled?: boolean; mode?: 'live' };
      if (!response.ok || status.enabled !== true || status.mode !== 'live') {
        setError('Online ordering is temporarily unavailable.');
        return;
      }
      setStep('checkout');
    } catch {
      setError('Could not confirm checkout availability. Please try again.');
    } finally {
      setCheckingCheckout(false);
    }
  }, []);

  useEffect(() => {
    if (open && startAtCheckout) void handleOpenCheckout();
  }, [open, startAtCheckout, handleOpenCheckout]);

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const sanitizedAddress: ShippingAddress = {
      firstName: sanitizeText(address.firstName, 60),
      lastName: sanitizeText(address.lastName, 60),
      email: sanitizeEmail(address.email),
      phone: sanitizePhone(address.phone),
      address1: sanitizeText(address.address1, 160),
      address2: sanitizeText(address.address2, 120),
      city: sanitizeText(address.city, 80),
      province: sanitizeText(address.province, 80),
      zip: sanitizePinCode(address.zip),
      countryCode: 'IN',
    };

    const validationError = validateShippingAddress(sanitizedAddress);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (submitting) return;
    const body = JSON.stringify({ items: cart, shippingAddress: sanitizedAddress, gateway: 'Prepaid' });
    if (requestRef.current?.body !== body) {
      requestRef.current = { body, key: crypto.randomUUID() };
    }
    const requestKey = requestRef.current.key;
    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestKey },
        body,
      });
      const data = (await response.json()) as { order?: Order; checkout?: RazorpayCheckout; error?: string };
      if (!response.ok || (!data.order && !data.checkout)) {
        setError(data.error || 'Could not place order. Please review your details.');
        return;
      }

      const order = data.order ?? await payWithRazorpay(data.checkout!, sanitizedAddress, requestKey);
      requestRef.current = null;
      setConfirmedOrder(order);
      setStep('confirmed');
      setAddress(EMPTY_ADDRESS);
      onOrderPlaced(order);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not complete your payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // All hooks are above this line: returning early before them broke the hook order (React error #310, blank screen).
  if (!open) return null;

  return (
    <div
      className="lt fixed inset-0 z-50 flex justify-end bg-[#231F1C]/75 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and One-Step Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={panelRef}
        className="w-full max-w-[440px] bg-[#111115] text-[#F7F2E9] h-full sm:rounded-[20px] flex flex-col shadow-[0_24px_60px_rgba(0,0,0,0.8)] border border-[#F7F2E9]/10 overflow-hidden will-change-transform"
      >
        {/* Top Colored Cart Bar */}
        <div className="px-5 py-3.5 bg-[#71342F] text-[#F7F2E9] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  if (submitting) return;
                  setStep('bag');
                  setError(null);
                }}
                aria-label="Back to cart"
                className="w-8 h-8 rounded-full bg-[#231F1C]/25 hover:bg-[#231F1C]/45 text-[#F7F2E9] flex items-center justify-center transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-sm sm:text-base font-extrabold tracking-[0.06em] uppercase">
              {step === 'bag' && `YOUR CART (${totalUnits})`}
              {step === 'checkout' && 'ONE-STEP CHECKOUT'}
              {step === 'confirmed' && 'ORDER CONFIRMED'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cart drawer"
            className="w-9 h-9 rounded-full hover:bg-[#231F1C]/25 text-[#F7F2E9] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auto-Discount Sub-Banner (Bag View) */}
        {step === 'bag' && (
          <div className="bg-[#231519] border-b border-[#F7F2E9]/8 px-4 py-2 text-center text-xs font-medium text-[#FFD3D2] shrink-0">
            No codes needed. Discounts apply on their own.
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {/* STEP 3: ORDER CONFIRMED */}
          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-4 py-2">
              <div className="bg-[#18181E] border border-[#D8BE91]/40 rounded-[16px] p-6 text-center">
                <CheckCircle2 className="w-10 h-10 text-[#D8BE91] mx-auto mb-3" />
                <p className="text-xs font-bold tracking-[0.12em] uppercase text-[#71342F]">
                  Payment received
                </p>
                <h3 className="font-display text-2xl font-bold mt-1 text-[#F7F2E9]">
                  Order #{confirmedOrder.orderNumber}
                </h3>
                <p className="text-sm text-[#F7F2E9]/75 mt-2 leading-relaxed">
                  {'Thank you, ' + confirmedOrder.shippingAddress.firstName + '! Your payment is confirmed and your order is saved.'}
                </p>
              </div>

              <div className="bg-[#18181E] border border-[#F7F2E9]/10 rounded-[16px] p-4 space-y-3">
                <h4 className="text-xs font-bold tracking-[0.1em] uppercase text-[#D8BE91]">
                  Receipt Summary
                </h4>
                <div className="divide-y divide-[#F7F2E9]/10">
                  {confirmedOrder.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.size}`}
                      className="py-2.5 flex justify-between text-sm gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F7F2E9] truncate">{item.title}</p>
                        <p className="text-xs text-[#F7F2E9]/60">
                          {PRINT_SIZE_SPECS[item.size].label} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-bold text-sm text-[#D8BE91] tabular-nums shrink-0">
                        {formatInr(item.lineTotalInr)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#F7F2E9]/10 space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#F7F2E9]/65">
                    <span>Payment Method</span>
                    <span className="font-semibold text-[#F7F2E9]">{confirmedOrder.gateway}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base pt-1">
                    <span>Total Paid</span>
                    <span className="text-[#D8BE91] tabular-nums">
                      {formatInr(confirmedOrder.totalInr)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full h-12 px-4 rounded-[12px] bg-[#71342F] hover:bg-[#D8BE91] text-[#F7F2E9] hover:text-[#231F1C] text-sm font-bold transition-colors"
              >
                Continue Browsing BagaBay
              </button>
            </div>
          )}

          {/* EMPTY BAG */}
          {step === 'bag' && (!breakdown || breakdown.items.length === 0) && (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-full bg-[#302925] border border-[#F7F2E9]/15 flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#D8BE91]" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#F7F2E9]">
                Your cart is empty
              </h3>
              <p className="text-sm text-[#F7F2E9]/65 mt-2 max-w-xs leading-relaxed">
                Pick a size directly on any canvas card to add it straight to your cart.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 h-11 px-6 rounded-[10px] bg-[#71342F] hover:bg-[#D8BE91] text-[#F7F2E9] hover:text-[#231F1C] text-xs font-bold tracking-wide uppercase transition-colors"
              >
                Browse Canvases
              </button>
            </div>
          )}

          {/* STEP 1: FLOATING CART VIEW (MATCHING REFERENCE LAYOUT) */}
          {step === 'bag' && breakdown && breakdown.items.length > 0 && (
            <>
              {/* Progressive 3-Tier Discount Milestone Bar */}
              <div className="pt-1 pb-2">
                <p className="text-center text-xs sm:text-[13px] font-semibold text-[#F7F2E9] mb-4">
                  {nextTier ? (
                    <>
                      Add{' '}
                      <span className="text-[#D8BE91] font-bold tabular-nums">
                        {formatInr(nextTier.thresholdInr - subtotal)}
                      </span>{' '}
                      more, get{' '}
                      <span className="text-[#71342F] font-bold">{nextTier.label}</span>.{' '}
                      {nextTier.thresholdInr === 2500 ? 'Max savings.' : 'Auto-applied.'}
                    </>
                  ) : (
                    <span className="text-[#D8BE91]">
                      15% OFF unlocked! Maximum savings &amp; free delivery active.
                    </span>
                  )}
                </p>

                <div className="relative px-2">
                  {/* Track */}
                  <div className="absolute left-6 right-6 top-[29px] h-[3px] bg-[#2B2B34] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#71342F] transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  {/* 3 Milestone Nodes */}
                  <div className="relative grid grid-cols-3 gap-2">
                    {DISCOUNT_TIERS.map((tier) => {
                      const unlocked = subtotal >= tier.thresholdInr;
                      return (
                        <div key={tier.thresholdInr} className="flex flex-col items-center">
                          <span className="text-[11px] font-bold text-[#71342F] tabular-nums mb-1.5">
                            {formatInr(tier.thresholdInr)}
                          </span>
                          <div
                            className={`w-6 h-6 rounded-[6px] flex items-center justify-center text-[11px] font-bold transition-colors ${
                              unlocked
                                ? 'bg-[#71342F] text-[#F7F2E9] shadow-[0_0_12px_rgba(239,48,43,0.45)]'
                                : 'bg-[#1F1F27] text-[#F7F2E9]/75 border border-[#F7F2E9]/25'
                            }`}
                          >
                            {unlocked ? (
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            ) : (
                              <span aria-hidden="true">%</span>
                            )}
                          </div>
                          <span
                            className={`mt-1.5 text-[10px] font-bold tracking-wide uppercase ${
                              unlocked ? 'text-[#F7F2E9]' : 'text-[#F7F2E9]/65'
                            }`}
                          >
                            {tier.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Grouped Cart Items Card */}
              <div className="bg-[#18181E] border border-[#F7F2E9]/10 rounded-[14px] divide-y divide-[#F7F2E9]/8">
                {breakdown.items.map((item) => {
                  const prod = productMap.get(item.productId);
                  const discountedLine = Math.round(
                    item.lineTotalInr * (1 - breakdown.discountRate)
                  );
                  const hasLineDiscount = breakdown.discountRate > 0;

                  return (
                    <div
                      key={`${item.productId}-${item.size}`}
                      className="p-3.5 flex items-start gap-3"
                    >
                      <div className="w-16 h-16 bg-transparent shrink-0 flex items-center justify-center">
                        <ArtworkImage
                          src={canvas3q(item.imageUrl)}
                          alt={item.title}
                          category={prod?.category}
                          className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-[13px] font-bold uppercase tracking-wide text-[#F7F2E9] leading-snug line-clamp-2">
                              {item.title}
                            </h3>
                            <p className="text-xs text-[#F7F2E9]/55 mt-0.5">
                              {PRINT_SIZE_SPECS[item.size].label}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold text-[#F7F2E9] tabular-nums">
                              {formatInr(hasLineDiscount ? discountedLine : item.lineTotalInr)}
                            </p>
                            {hasLineDiscount && (
                              <p className="text-[11px] text-[#F7F2E9]/45 line-through tabular-nums">
                                {formatInr(item.lineTotalInr)}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Compact Trash + Quantity Stepper */}
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId, item.size)}
                            aria-label={`Remove ${item.title} (${PRINT_SIZE_SPECS[item.size].label})`}
                            className="w-8 h-8 rounded-[8px] border border-[#F7F2E9]/15 bg-[#111115] text-[#F7F2E9]/65 hover:text-[#71342F] hover:border-[#71342F]/50 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          <div className="inline-flex items-center h-8 rounded-[8px] border border-[#F7F2E9]/15 bg-[#111115] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.size, -1)}
                              aria-label={`Decrease quantity for ${item.title}`}
                              className="w-8 h-8 flex items-center justify-center text-[#F7F2E9]/80 hover:bg-[#F7F2E9]/10 transition-colors"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold tabular-nums text-[#F7F2E9]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.size, 1)}
                              aria-label={`Increase quantity for ${item.title}`}
                              className="w-8 h-8 flex items-center justify-center text-[#F7F2E9]/80 hover:bg-[#F7F2E9]/10 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coupon Row + Expandable Savings Summary */}
              <div className="bg-[#18181E] border border-[#F7F2E9]/10 rounded-[14px] overflow-hidden">
                <form
                  onSubmit={handleApplyCoupon}
                  className="px-3.5 py-2.5 flex items-center gap-2"
                >
                  <BadgePercent className="w-4 h-4 text-[#F7F2E9]/60 shrink-0" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter coupon code"
                    aria-label="Enter coupon code"
                    maxLength={24}
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/45 focus:outline-none"
                  />
                  {couponInput.trim().length > 0 && (
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-md bg-[#D8BE91] text-[#231F1C] text-[11px] font-bold hover:bg-[#71342F] hover:text-[#F7F2E9] transition-colors whitespace-nowrap"
                    >
                      Apply
                    </button>
                  )}
                </form>

                {couponFeedback && (
                  <p className="px-3.5 pb-2.5 text-[11px] text-[#D8BE91]">{couponFeedback}</p>
                )}

                {totalSaved > 0 && (
                  <div className="border-t border-[#F7F2E9]/8 bg-[#1F1B14]">
                    <button
                      type="button"
                      onClick={() => setSavingsExpanded((prev) => !prev)}
                      aria-expanded={savingsExpanded}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#D8BE91] hover:bg-[#F7F2E9]/5 transition-colors"
                    >
                      <span className="tabular-nums">
                        {formatInr(totalSaved)} Saved with discounts!
                      </span>
                      {savingsExpanded ? (
                        <ChevronUp className="w-4 h-4 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0" />
                      )}
                    </button>

                    {savingsExpanded && (
                      <div className="px-3.5 pb-3 pt-1 space-y-1 text-xs text-[#F7F2E9]/75 border-t border-[#F7F2E9]/8">
                        {breakdown.discountInr > 0 && (
                          <div className="flex justify-between">
                            <span>Auto Bundle Discount ({breakdown.discountTierLabel})</span>
                            <span className="text-[#D8BE91] font-semibold tabular-nums">
                              -{formatInr(breakdown.discountInr)}
                            </span>
                          </div>
                        )}
                        {shippingSaved > 0 && (
                          <div className="flex justify-between">
                            <span>Free Pan-India Delivery</span>
                            <span className="text-[#D8BE91] font-semibold tabular-nums">
                              -{formatInr(shippingSaved)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* STEP 2: ONE-STEP EXPRESS CHECKOUT (ALL SHIPPING + PAYMENT ON ONE SCREEN) */}
          {step === 'checkout' && breakdown && (
            <form id="checkout-form" autoComplete="on" onSubmit={handlePlaceOrder} className="space-y-3.5">
              {error && (
                <div
                  role="alert"
                  className="bg-[#71342F] text-[#F7F2E9] rounded-[12px] text-xs font-semibold px-4 py-3"
                >
                  {error}
                </div>
              )}

              {/* Compact Order Recap Strip */}
              <div className="bg-[#18181E] border border-[#F7F2E9]/10 rounded-[12px] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-[#F7F2E9]/75">
                  {totalUnits} {totalUnits === 1 ? 'canvas' : 'canvases'} ·{' '}
                  {breakdown.shippingInr === 0 ? 'Free Delivery' : `Delivery ${formatInr(breakdown.shippingInr)}`}
                </span>
                <span className="font-bold text-[#D8BE91] tabular-nums">
                  {formatInr(breakdown.totalInr)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="checkout-first-name" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    First Name
                  </label>
                  <input
                    id="checkout-first-name"
                    name="given-name" autoComplete="given-name" autoCapitalize="words"
                    type="text"
                    required
                    maxLength={60}
                    value={address.firstName}
                    onChange={(e) => setAddress({ ...address, firstName: e.target.value })}
                    placeholder="Aarav"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-last-name" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    Last Name
                  </label>
                  <input
                    id="checkout-last-name"
                    name="family-name" autoComplete="family-name" autoCapitalize="words"
                    type="text"
                    required
                    maxLength={60}
                    value={address.lastName}
                    onChange={(e) => setAddress({ ...address, lastName: e.target.value })}
                    placeholder="Mehta"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="checkout-phone" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    Mobile (10 digits)
                  </label>
                  <input
                    id="checkout-phone"
                    name="tel" autoComplete="tel" inputMode="tel"
                    type="tel"
                    required
                    maxLength={20}
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 tabular-nums focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    Email
                  </label>
                  <input
                    id="checkout-email"
                    name="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false}
                    type="email"
                    required
                    maxLength={120}
                    value={address.email}
                    onChange={(e) => setAddress({ ...address, email: e.target.value })}
                    placeholder="aarav@example.in"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-address1" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                  Delivery Address
                </label>
                <input
                  id="checkout-address1"
                  name="address-line1" autoComplete="address-line1" autoCapitalize="words"
                  type="text"
                  required
                  maxLength={160}
                  value={address.address1}
                  onChange={(e) => setAddress({ ...address, address1: e.target.value })}
                  placeholder="House / Flat No., Building, Street"
                  className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                />
              </div>

              <div>
                <label htmlFor="checkout-address2" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                  Landmark (Optional)
                </label>
                <input
                  id="checkout-address2"
                  name="address-line2" autoComplete="address-line2" autoCapitalize="words"
                  type="text"
                  maxLength={120}
                  value={address.address2}
                  onChange={(e) => setAddress({ ...address, address2: e.target.value })}
                  placeholder="Near Pali Hill"
                  className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="checkout-city" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    City
                  </label>
                  <input
                    id="checkout-city"
                    name="address-level2" autoComplete="address-level2" autoCapitalize="words"
                    type="text"
                    required
                    maxLength={80}
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    placeholder="Mumbai"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-province" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    State
                  </label>
                  <input
                    id="checkout-province"
                    name="address-level1" autoComplete="address-level1" autoCapitalize="words"
                    type="text"
                    required
                    maxLength={80}
                    value={address.province}
                    onChange={(e) => setAddress({ ...address, province: e.target.value })}
                    placeholder="Maharashtra"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-zip" className="block text-xs font-semibold mb-1 text-[#F7F2E9]/80">
                    PIN Code
                  </label>
                  <input
                    id="checkout-zip"
                    name="postal-code" autoComplete="postal-code" inputMode="numeric"
                    type="text"
                    required
                    maxLength={8}
                    value={address.zip}
                    onChange={(e) => setAddress({ ...address, zip: e.target.value })}
                    placeholder="400050"
                    className="w-full h-10 px-3 rounded-[10px] bg-[#18181E] border border-[#F7F2E9]/18 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 tabular-nums focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
              </div>

              <div className="rounded-[12px] border border-[#F7F2E9]/15 bg-[#18181E] p-3">
                <p className="text-sm font-bold">Pay online with Razorpay</p>
                <p className="mt-1 text-xs text-[#F7F2E9]/65">
                  Choose from the payment methods available in Razorpay Checkout.
                </p>
              </div>
            </form>
          )}
        </div>

        {/* Sticky Bottom Footer (COD Notice + Estimated Total + Bold Checkout CTA) */}
        {breakdown && breakdown.items.length > 0 && step !== 'confirmed' && (
          <div className="shrink-0 border-t border-[#F7F2E9]/10 bg-[#0D0D11]">
            <div className="bg-[#08080A] px-4 py-2 text-center text-[11px] font-semibold text-[#F7F2E9]/85 border-b border-[#F7F2E9]/8">
              Online payments through Razorpay.
            </div>

            <div className="px-4 sm:px-5 py-3.5 space-y-3">
              {/* Collapsible Estimated Total Row */}
              <div>
                <button
                  type="button"
                  onClick={() => setTotalsExpanded((prev) => !prev)}
                  aria-expanded={totalsExpanded}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#F7F2E9]/85">
                    <Receipt className="w-4 h-4 text-[#F7F2E9]/60" />
                    <span>Estimated total</span>
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="text-right">
                      <span className="flex items-baseline justify-end gap-1.5">
                        {breakdown.discountInr > 0 && (
                          <span className="text-xs text-[#F7F2E9]/45 line-through tabular-nums">
                            {formatInr(breakdown.subtotalInr + breakdown.shippingInr)}
                          </span>
                        )}
                        <span className="text-base sm:text-lg font-extrabold text-[#F7F2E9] tabular-nums">
                          {formatInr(breakdown.totalInr)}
                        </span>
                      </span>
                      {totalSaved > 0 && (
                        <span className="block text-[11px] font-bold text-[#71342F] tabular-nums">
                          You saved {formatInr(totalSaved)}!
                        </span>
                      )}
                    </span>
                    {totalsExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#F7F2E9]/60 shrink-0" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-[#F7F2E9]/60 shrink-0" />
                    )}
                  </span>
                </button>

                {totalsExpanded && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#F7F2E9]/10 space-y-1 text-xs text-[#F7F2E9]/70">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums text-[#F7F2E9]">
                        {formatInr(breakdown.subtotalInr)}
                      </span>
                    </div>
                    {breakdown.discountInr > 0 && (
                      <div className="flex justify-between text-[#D8BE91]">
                        <span>Auto Discount ({breakdown.discountTierLabel})</span>
                        <span className="tabular-nums">-{formatInr(breakdown.discountInr)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Shipping</span>
                      <span className="tabular-nums text-[#F7F2E9]">
                        {breakdown.shippingInr === 0 ? 'Free' : formatInr(breakdown.shippingInr)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Checkout / One-Step Place Order CTA */}
              {step === 'bag' && error && <p role="alert" className="text-sm text-[#D8BE91]">{error}</p>}
              {step === 'bag' ? (
                <button
                  type="button"
                  onClick={handleOpenCheckout}
                  disabled={checkingCheckout}
                  className="w-full h-12 px-5 rounded-[12px] bg-[#71342F] hover:bg-[#D8BE91] text-[#F7F2E9] hover:text-[#231F1C] font-extrabold text-sm sm:text-base flex items-center justify-between transition-colors shadow-[0_8px_20px_rgba(239,48,43,0.3)]"
                >
                  <span>{checkingCheckout ? 'Checking availability…' : 'Checkout'}</span>
                </button>
              ) : (
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-full h-12 px-5 rounded-[12px] bg-[#71342F] hover:bg-[#D8BE91] disabled:opacity-60 text-[#F7F2E9] hover:text-[#231F1C] font-extrabold text-sm sm:text-base flex items-center justify-between transition-colors shadow-[0_8px_20px_rgba(239,48,43,0.3)]"
                >
                  <span>
                    {submitting
                      ? 'Processing payment...'
                      : `Pay Now · ${formatInr(breakdown.totalInr)}`}
                  </span>
                  <PaymentMethodBadges />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
