import { useEffect, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { CartItem, Order, PrintSizeKey, Product, ShippingAddress } from '../types/commerce';
import {
  BUNDLE_DISCOUNT_THRESHOLD_INR,
  calculateOrderTotals,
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
import { ArtworkImage } from './ArtworkImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  cart: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (productId: string, size: PrintSizeKey, delta: number) => void;
  onChangeSize: (productId: string, oldSize: PrintSizeKey, newSize: PrintSizeKey) => void;
  onRemoveItem: (productId: string, size: PrintSizeKey) => void;
  onOrderPlaced: (order: Order) => void;
}

const SIZE_ORDER: PrintSizeKey[] = ['8x12', '16x20', '20x30'];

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

export function CartCheckoutDrawer({
  open,
  cart,
  products,
  onClose,
  onUpdateQty,
  onChangeSize,
  onRemoveItem,
  onOrderPlaced,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [address, setAddress] = useState<ShippingAddress>(EMPTY_ADDRESS);
  const [gateway, setGateway] = useState<'Prepaid' | 'COD'>('Prepaid');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setError(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step]);

  useGSAP(
    () => {
      if (!open || !panelRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(
        panelRef.current,
        { xPercent: 100 },
        { xPercent: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform' }
      );
    },
    { dependencies: [open] }
  );

  if (!open) return null;

  let breakdown = null;
  if (cart.length > 0) {
    try {
      breakdown = calculateOrderTotals(cart, products);
    } catch {
      breakdown = null;
    }
  }

  const productMap = new Map(products.map((p) => [p.id, p]));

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

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          shippingAddress: sanitizedAddress,
          gateway,
        }),
      });
      const data = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !data.order) {
        setError(data.error || 'Could not place order. Please review your details.');
        return;
      }

      setConfirmedOrder(data.order);
      setStep('confirmed');
      setAddress(EMPTY_ADDRESS);
      onOrderPlaced(data.order);
    } catch {
      setError('Network error while placing your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0A0A0C]/80"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={panelRef}
        className="w-full max-w-lg bg-[#0A0A0C] text-[#FFFFFF] h-full flex flex-col shadow-2xl border-l-2 border-[#FFDA24] will-change-transform"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b-2 border-[#0A0A0C] flex items-center justify-between bg-[#FFDA24] text-[#0A0A0C]">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setStep('bag');
                  setError(null);
                }}
                aria-label="Back to bag"
                className="w-9 h-9 rounded-full bg-[#0A0A0C] text-[#FFDA24] flex items-center justify-center hover:bg-[#EF302B] hover:text-[#FFFFFF]"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              {step === 'bag' && 'Your Bag'}
              {step === 'checkout' && 'Shipping & Payment'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bag drawer"
            className="w-10 h-10 rounded-full bg-[#0A0A0C] text-[#FFDA24] flex items-center justify-center hover:bg-[#EF302B] hover:text-[#FFFFFF] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-5">
              <div className="bg-[#141418] border-2 border-[#FFDA24] rounded-[16px] p-6 text-center shadow-[4px_4px_0_#7C3AED]">
                <CheckCircle2 className="w-10 h-10 text-[#FFDA24] mx-auto mb-3" />
                <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#EF302B]">
                  Order Received · Print Studio Queue
                </p>
                <h3 className="font-display text-2xl font-bold mt-1 text-[#FFFFFF]">
                  Order #{confirmedOrder.orderNumber}
                </h3>
                <p className="text-sm text-[#FFFFFF]/80 mt-2 leading-relaxed">
                  Awesome choice, {confirmedOrder.shippingAddress.firstName}! Your BagaBay stretched
                  canvas is confirmed and being prepped for delivery across India.
                </p>
              </div>

              <div className="bg-[#141418] border border-[#FFFFFF]/20 rounded-[16px] p-5 space-y-3">
                <h4 className="text-xs font-bold tracking-[0.12em] uppercase text-[#FFDA24]">
                  Receipt Summary
                </h4>
                <div className="divide-y divide-[#FFFFFF]/12">
                  {confirmedOrder.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.size}`}
                      className="py-3 flex justify-between text-sm"
                    >
                      <div>
                        <p className="font-bold text-[#FFFFFF]">{item.title}</p>
                        <p className="text-xs text-[#FFFFFF]/65">
                          {PRINT_SIZE_SPECS[item.size].label} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-bold text-sm text-[#FFDA24] tabular-nums">
                        {formatInr(item.lineTotalInr)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#FFFFFF]/15 space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#FFFFFF]/70">
                    <span>Payment Method</span>
                    <span className="font-semibold text-[#FFFFFF]">{confirmedOrder.gateway}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base pt-1">
                    <span>Total</span>
                    <span className="text-[#FFDA24] tabular-nums">
                      {formatInr(confirmedOrder.totalInr)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full h-12 px-4 rounded-[12px] bg-[#FFDA24] text-[#0A0A0C] text-sm font-bold hover:bg-[#EF302B] hover:text-[#FFFFFF] transition-colors"
              >
                Keep Browsing BagaBay
              </button>
            </div>
          )}

          {step === 'bag' && (!breakdown || breakdown.items.length === 0) && (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-full bg-[#FFDA24] border-2 border-[#0A0A0C] flex items-center justify-center mb-4 shadow-[3px_3px_0_#7C3AED]">
                <ShoppingBag className="w-7 h-7 text-[#0A0A0C]" />
              </div>
              <h3 className="font-display text-2xl font-bold text-[#FFFFFF]">
                Your bag is empty
              </h3>
              <p className="text-sm text-[#FFFFFF]/70 mt-2 max-w-xs leading-relaxed">
                Your walls are waiting for a little cosmic energy. Tap any artwork to get started.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 h-11 px-6 rounded-full bg-[#FFDA24] text-[#0A0A0C] text-xs font-bold tracking-wide uppercase hover:bg-[#EF302B] hover:text-[#FFFFFF] transition-colors"
              >
                Explore Artworks
              </button>
            </div>
          )}

          {step === 'bag' && breakdown && breakdown.items.length > 0 && (
            <div className="space-y-4">
              <div className="bg-[#7C3AED] text-[#FFFFFF] border-2 border-[#FFDA24]/50 rounded-[12px] px-4 py-3 text-xs font-medium">
                {breakdown.subtotalInr >= BUNDLE_DISCOUNT_THRESHOLD_INR ? (
                  <span>
                    15% Bundle Discount unlocked — you saved{' '}
                    <strong className="text-[#FFDA24]">{formatInr(breakdown.discountInr)}</strong>{' '}
                    plus free delivery!
                  </span>
                ) : (
                  <span>
                    Add{' '}
                    <strong className="text-[#FFDA24] tabular-nums">
                      {formatInr(BUNDLE_DISCOUNT_THRESHOLD_INR - breakdown.subtotalInr)}
                    </strong>{' '}
                    more for <strong>15% off</strong> your bundle.
                    {breakdown.subtotalInr < FREE_SHIPPING_THRESHOLD_INR && (
                      <>
                        {' '}
                        Free delivery starts at{' '}
                        <span className="tabular-nums">
                          {formatInr(FREE_SHIPPING_THRESHOLD_INR)}
                        </span>
                        .
                      </>
                    )}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {breakdown.items.map((item) => {
                  const prod = productMap.get(item.productId);
                  return (
                    <div
                      key={`${item.productId}-${item.size}`}
                      className="bg-[#141418] border border-[#FFFFFF]/20 rounded-[14px] p-3.5 flex gap-3.5"
                    >
                      <div className="w-20 h-20 bg-transparent shrink-0 flex items-center justify-center">
                        <ArtworkImage
                          src={item.imageUrl}
                          alt={item.title}
                          category={prod?.category}
                          className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display font-bold text-base text-[#FFFFFF] truncate">
                              {item.title}
                            </h3>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.productId, item.size)}
                              aria-label={`Remove ${item.title}`}
                              className="text-[#FFFFFF]/55 hover:text-[#EF302B] p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center gap-2">
                            <label
                              htmlFor={`bag-size-${item.productId}-${item.size}`}
                              className="text-xs font-medium text-[#FFFFFF]/65"
                            >
                              Size:
                            </label>
                            <select
                              id={`bag-size-${item.productId}-${item.size}`}
                              value={item.size}
                              onChange={(e) =>
                                onChangeSize(
                                  item.productId,
                                  item.size,
                                  e.target.value as PrintSizeKey
                                )
                              }
                              className="h-8 px-2 rounded-lg bg-[#0A0A0C] border border-[#FFFFFF]/25 text-xs font-semibold text-[#FFFFFF]"
                            >
                              {SIZE_ORDER.map((sk) => {
                                const vPrice = prod?.variants[sk]?.priceInr;
                                return (
                                  <option key={sk} value={sk}>
                                    {PRINT_SIZE_SPECS[sk].label}
                                    {vPrice ? ` (${formatInr(vPrice)})` : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center rounded-lg border border-[#FFFFFF]/25 bg-[#0A0A0C] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.size, -1)}
                              aria-label={`Decrease quantity for ${item.title}`}
                              className="w-8 h-8 flex items-center justify-center hover:bg-[#FFDA24] hover:text-[#0A0A0C]"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.size, 1)}
                              aria-label={`Increase quantity for ${item.title}`}
                              className="w-8 h-8 flex items-center justify-center hover:bg-[#FFDA24] hover:text-[#0A0A0C]"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-[#FFDA24] tabular-nums">
                            {formatInr(item.lineTotalInr)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'checkout' && breakdown && (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="bg-[#EF302B] text-[#FFFFFF] rounded-[12px] text-xs font-semibold px-4 py-3"
                >
                  {error}
                </div>
              )}

              {/* Print Size Confirmation */}
              <div className="bg-[#141418] border border-[#FFFFFF]/20 rounded-[14px] p-4 space-y-3">
                <p className="text-xs font-bold tracking-[0.1em] uppercase text-[#FFDA24]">
                  Confirm Canvas Sizes
                </p>
                {breakdown.items.map((item) => {
                  const prod = productMap.get(item.productId);
                  return (
                    <div
                      key={`${item.productId}-${item.size}`}
                      className="flex flex-col gap-2 pb-3 border-b last:border-b-0 last:pb-0 border-[#FFFFFF]/12"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-bold text-[#FFFFFF] truncate">
                          {item.title} × {item.quantity}
                        </p>
                        <p className="text-xs font-bold text-[#FFDA24] tabular-nums shrink-0">
                          {formatInr(item.lineTotalInr)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SIZE_ORDER.map((sk) => {
                          const active = item.size === sk;
                          return (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => onChangeSize(item.productId, item.size, sk)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap border ${
                                active
                                  ? 'bg-[#7C3AED] text-[#FFFFFF] border-[#FFDA24]'
                                  : 'bg-[#0A0A0C] text-[#FFFFFF]/80 border-[#FFFFFF]/20 hover:border-[#FFDA24]'
                              }`}
                            >
                              {PRINT_SIZE_SPECS[sk].shortLabel}
                              {prod?.variants[sk] ? ` · ${formatInr(prod.variants[sk].priceInr)}` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="checkout-first-name" className="block text-xs font-semibold mb-1">
                    First Name
                  </label>
                  <input
                    id="checkout-first-name"
                    type="text"
                    required
                    maxLength={60}
                    value={address.firstName}
                    onChange={(e) => setAddress({ ...address, firstName: e.target.value })}
                    placeholder="Aarav"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-last-name" className="block text-xs font-semibold mb-1">
                    Last Name
                  </label>
                  <input
                    id="checkout-last-name"
                    type="text"
                    required
                    maxLength={60}
                    value={address.lastName}
                    onChange={(e) => setAddress({ ...address, lastName: e.target.value })}
                    placeholder="Mehta"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-semibold mb-1">
                    Email Address
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    maxLength={120}
                    value={address.email}
                    onChange={(e) => setAddress({ ...address, email: e.target.value })}
                    placeholder="aarav@example.in"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-phone" className="block text-xs font-semibold mb-1">
                    Mobile Number (10 digits)
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    maxLength={15}
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 tabular-nums focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-address1" className="block text-xs font-semibold mb-1">
                  Street Address
                </label>
                <input
                  id="checkout-address1"
                  type="text"
                  required
                  maxLength={160}
                  value={address.address1}
                  onChange={(e) => setAddress({ ...address, address1: e.target.value })}
                  placeholder="House / Flat No., Building, Street"
                  className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                />
              </div>

              <div>
                <label htmlFor="checkout-address2" className="block text-xs font-semibold mb-1">
                  Landmark / Locality (Optional)
                </label>
                <input
                  id="checkout-address2"
                  type="text"
                  maxLength={120}
                  value={address.address2}
                  onChange={(e) => setAddress({ ...address, address2: e.target.value })}
                  placeholder="Near Pali Hill"
                  className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="checkout-city" className="block text-xs font-semibold mb-1">
                    City
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    required
                    maxLength={80}
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    placeholder="Mumbai"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-province" className="block text-xs font-semibold mb-1">
                    State
                  </label>
                  <input
                    id="checkout-province"
                    type="text"
                    required
                    maxLength={80}
                    value={address.province}
                    onChange={(e) => setAddress({ ...address, province: e.target.value })}
                    placeholder="Maharashtra"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-zip" className="block text-xs font-semibold mb-1">
                    PIN Code
                  </label>
                  <input
                    id="checkout-zip"
                    type="text"
                    required
                    maxLength={6}
                    value={address.zip}
                    onChange={(e) => setAddress({ ...address, zip: e.target.value })}
                    placeholder="400050"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#141418] border border-[#FFFFFF]/25 text-sm text-[#FFFFFF] placeholder:text-[#FFFFFF]/35 tabular-nums focus:outline-none focus:border-[#FFDA24]"
                  />
                </div>
              </div>

              <fieldset className="pt-1">
                <legend className="text-xs font-semibold mb-2">Payment Method</legend>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setGateway('Prepaid')}
                    className={`p-3.5 rounded-[12px] border-2 text-left transition-colors ${
                      gateway === 'Prepaid'
                        ? 'bg-[#7C3AED] text-[#FFFFFF] border-[#FFDA24]'
                        : 'bg-[#141418] text-[#FFFFFF] border-[#FFFFFF]/20'
                    }`}
                  >
                    <div className="text-sm font-bold">Prepaid</div>
                    <div
                      className={`text-xs mt-0.5 ${
                        gateway === 'Prepaid' ? 'text-[#FFDA24]' : 'text-[#FFFFFF]/60'
                      }`}
                    >
                      UPI / Card · Fast Dispatch
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGateway('COD')}
                    className={`p-3.5 rounded-[12px] border-2 text-left transition-colors ${
                      gateway === 'COD'
                        ? 'bg-[#7C3AED] text-[#FFFFFF] border-[#FFDA24]'
                        : 'bg-[#141418] text-[#FFFFFF] border-[#FFFFFF]/20'
                    }`}
                  >
                    <div className="text-sm font-bold">Cash on Delivery</div>
                    <div
                      className={`text-xs mt-0.5 ${
                        gateway === 'COD' ? 'text-[#FFDA24]' : 'text-[#FFFFFF]/60'
                      }`}
                    >
                      Pay at doorstep across India
                    </div>
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </div>

        {/* Footer Totals & Action */}
        {breakdown && breakdown.items.length > 0 && step !== 'confirmed' && (
          <div className="px-5 sm:px-6 py-4 border-t border-[#FFFFFF]/15 bg-[#141418] space-y-3.5">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#FFFFFF]/70">
                <span>Subtotal</span>
                <span className="font-semibold text-[#FFFFFF] tabular-nums">
                  {formatInr(breakdown.subtotalInr)}
                </span>
              </div>
              {breakdown.discountInr > 0 && (
                <div className="flex justify-between text-[#FFDA24] font-semibold">
                  <span>Bundle Savings (15%)</span>
                  <span className="tabular-nums">-{formatInr(breakdown.discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#FFFFFF]/70">
                <span>Delivery</span>
                <span className="font-semibold text-[#FFFFFF] tabular-nums">
                  {breakdown.shippingInr === 0 ? 'Free' : formatInr(breakdown.shippingInr)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-base pt-2 border-t border-[#FFFFFF]/15">
                <span>Total</span>
                <span className="text-[#FFDA24] tabular-nums">
                  {formatInr(breakdown.totalInr)}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-12 px-5 rounded-[12px] border-2 border-[#0A0A0C] bg-[#EF302B] hover:bg-[#FFDA24] text-[#FFFFFF] hover:text-[#0A0A0C] font-bold text-sm shadow-[4px_4px_0_#FFDA24] transition-colors"
              >
                Proceed to Checkout
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full h-12 px-5 rounded-[12px] border-2 border-[#0A0A0C] bg-[#EF302B] hover:bg-[#FFDA24] disabled:opacity-60 text-[#FFFFFF] hover:text-[#0A0A0C] font-bold text-sm shadow-[4px_4px_0_#FFDA24] transition-colors"
              >
                {submitting
                  ? 'Confirming Order...'
                  : `Place ${gateway} Order · ${formatInr(breakdown.totalInr)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
