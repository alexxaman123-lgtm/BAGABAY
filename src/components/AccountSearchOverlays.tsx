import { startingVariant } from '../catalog/canvasOptions';
import { artworkAlt, displayName, editorial } from '../catalog/editorial';
import { canvas3q } from '../utils/mockups';
import { expandPanel } from './motion/expandPanel';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Heart, Package, Plus, Search, Trash2, X } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { ArtworkImage } from './ArtworkImage';

interface SearchOverlayProps {
  origin: DOMRect | null;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (productId: string, size?: PrintSizeKey) => void;
}

export function SearchOverlay({
  origin,
  products,
  onClose,
  onSelectProduct,
  onQuickAdd,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const open = !!origin;
  useLayoutEffect(() => {
    if (origin && panel.current) return expandPanel(panel.current, origin);
  }, [origin]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matches = q
    ? products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          displayName(p).toLowerCase().includes(q) ||
          Boolean(editorial(p)?.seoTitle.toLowerCase().includes(q)) ||
          p.zodiacSign.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q)
      )
    : products.slice(0, 6);

  return (
    <div
      className="lt fixed inset-0 z-50 bg-[#231F1C]/85 flex items-start justify-center p-4 sm:p-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Search BAGABAY artworks"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panel} className="w-full max-w-3xl bg-[#231F1C] text-[#F7F2E9] border-2 border-[#D8BE91] rounded-[20px] shadow-sm mt-8 sm:mt-14 overflow-hidden">
        <div className="flex items-center gap-3 px-5 sm:px-6 h-16 border-b-2 border-[#231F1C] bg-[#D8BE91] text-[#231F1C]">
          <Search className="w-5 h-5 text-[#231F1C] shrink-0" />
          <label htmlFor="bagabay-search-input" className="sr-only">
            Search stretched canvases or collections
          </label>
          <input
            id="bagabay-search-input"
            type="search"
            autoFocus
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Shiva, 7 Horses, Ganesha, Krishna, Kashi, Buddha..."
            className="min-w-0 flex-1 bg-transparent text-sm sm:text-base font-medium text-[#231F1C] placeholder:text-[#231F1C]/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="w-10 h-10 rounded-full bg-[#231F1C] text-[#D8BE91] flex items-center justify-center hover:bg-[#71342F] hover:text-[#F7F2E9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 max-h-[68vh] overflow-y-auto">
          <p className="text-xs font-bold tracking-[0.12em] uppercase text-[#D8BE91] mb-4">
            {q ? `Results (${matches.length})` : 'Popular Canvases'}
          </p>

          {matches.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#F7F2E9]/70">
              No canvases match &ldquo;{query}&rdquo;. Try Shiva, 7 Horses, Ganesha, Kashi, or Buddha.
            </p>
          ) : (
            <div className="divide-y divide-[#F7F2E9]/12">
              {matches.map((product) => {
                const start = startingVariant(product);
                const startPrice = start.priceInr;
                return (
                  <div
                    key={product.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectProduct(product);
                      }}
                      className="flex items-center gap-4 text-left min-w-0 flex-1 group"
                    >
                      <div className="w-16 h-16 bg-transparent shrink-0 flex items-center justify-center">
                        <ArtworkImage
                          src={canvas3q(product.imageUrl)}
                          alt={displayName(product)}
                          category={product.category}
                          className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#D8BE91] truncate">
                          {product.zodiacSign}
                        </p>
                        <p className="font-display font-bold text-base sm:text-lg text-[#F7F2E9] group-hover:text-[#D8BE91] truncate">
                          {displayName(product)}
                        </p>
                        <p className="text-xs font-bold text-[#F7F2E9]/75 tabular-nums">
                          {formatInr(startPrice)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={!start.inStock}
                        onClick={() => {
                          onQuickAdd(product.id, start.size);
                          onClose();
                        }}
                        className="h-9 px-3 rounded-lg bg-[#71342F] text-[#F7F2E9] text-xs font-bold hover:bg-[#D8BE91] hover:text-[#231F1C] inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        aria-label={`View ${displayName(product)}`}
                        className="w-9 h-9 rounded-lg border border-[#F7F2E9]/25 flex items-center justify-center text-[#F7F2E9] hover:border-[#D8BE91] hover:bg-[#D8BE91] hover:text-[#231F1C] transition-colors"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface TrackedOrderSummary {
  orderNumber: string;
  shipment?: { carrier: string; trackingNumber: string };
  status: string;
  createdAt: string;
  totalInr: number;
  gateway: string;
  items: Array<{ title: string; size: PrintSizeKey; quantity: number }>;
}

interface AccountDrawerProps {
  open: boolean;
  products: Product[];
  wishlistIds: string[];
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (productId: string, size?: PrintSizeKey) => void;
}

export function AccountDrawer({
  open,
  products,
  wishlistIds,
  onClose,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
}: AccountDrawerProps) {
  const [tab, setTab] = useState<'wishlist' | 'orders'>('wishlist');
  const [trackInput, setTrackInput] = useState('');
  const [trackContact, setTrackContact] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackResult, setTrackResult] = useState<TrackedOrderSummary | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleTrackOrder = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedOrder = trackInput.trim().toUpperCase();
    const cleanedContact = trackContact.trim();
    if (!cleanedOrder || !cleanedContact) {
      setTrackError('Enter both your order number and the email or mobile number used at checkout.');
      return;
    }
    setTrackLoading(true);
    setTrackError(null);
    setTrackResult(null);
    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: cleanedOrder,
          contact: cleanedContact,
        }),
      });
      const data = (await res.json()) as TrackedOrderSummary & { error?: string };
      if (!res.ok) {
        setTrackError(
          data.error || 'No matching order found. Check your order number and checkout contact.'
        );
      } else {
        setTrackResult(data);
      }
    } catch {
      setTrackError('Could not look up order status right now.');
    } finally {
      setTrackLoading(false);
    }
  };

  return (
    <div
      className="lt fixed inset-0 z-50 flex justify-end bg-[#231F1C]/80"
      role="dialog"
      aria-modal="true"
      aria-label="Account, Wishlist and Order Tracking"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#231F1C] text-[#F7F2E9] h-full flex flex-col border-l-2 border-[#35483E] shadow-2xl">
        <div className="px-6 py-4 border-b-2 border-[#231F1C] bg-[#35483E] text-[#F7F2E9] flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Your Account</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account drawer"
            className="w-10 h-10 rounded-full bg-[#231F1C] text-[#D8BE91] flex items-center justify-center hover:bg-[#71342F] hover:text-[#F7F2E9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-[#F7F2E9]/15 bg-[#302925]">
          <button
            type="button"
            onClick={() => setTab('wishlist')}
            className={`h-11 text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-2 border-b-2 transition-colors ${
              tab === 'wishlist'
                ? 'border-[#71342F] text-[#D8BE91]'
                : 'border-transparent text-[#F7F2E9]/65 hover:text-[#F7F2E9]'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Wishlist ({savedProducts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`h-11 text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-2 border-b-2 transition-colors ${
              tab === 'orders'
                ? 'border-[#D8BE91] text-[#D8BE91]'
                : 'border-transparent text-[#F7F2E9]/65 hover:text-[#F7F2E9]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Track Order</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'wishlist' ? (
            savedProducts.length === 0 ? (
              <div className="py-16 text-center">
                <Heart className="w-8 h-8 text-[#71342F] mx-auto mb-3" />
                <h3 className="font-display text-xl font-bold text-[#F7F2E9]">
                  No saved prints yet
                </h3>
                <p className="text-xs text-[#F7F2E9]/65 mt-2 leading-relaxed">
                  Tap the heart icon inside any artwork detail view to save favorites here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {savedProducts.map((product) => {
                  const start = startingVariant(product);
                const startPrice = start.priceInr;
                  return (
                    <div
                      key={product.id}
                      className="bg-[#302925] border border-[#F7F2E9]/20 rounded-[14px] p-3 flex gap-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="w-16 h-16 bg-transparent shrink-0 flex items-center justify-center"
                      >
                        <ArtworkImage
                          src={canvas3q(product.imageUrl)}
                          alt={displayName(product)}
                          category={product.category}
                          className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                        />
                      </button>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-display font-bold text-base text-[#F7F2E9] truncate">
                              {displayName(product)}
                            </p>
                            <p className="text-xs font-bold text-[#D8BE91] tabular-nums">
                              {formatInr(startPrice)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product.id)}
                            aria-label={`Remove ${displayName(product)} from wishlist`}
                            className="p-1 text-[#F7F2E9]/55 hover:text-[#71342F]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={!start.inStock}
                        onClick={() => {
                          onQuickAdd(product.id, start.size);
                            onClose();
                          }}
                          className="mt-2 h-8 px-3 rounded-lg bg-[#D8BE91] text-[#231F1C] text-xs font-bold hover:bg-[#71342F] hover:text-[#F7F2E9] w-fit transition-colors"
                        >
                          Move to Bag
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-5">
              <p className="text-xs text-[#F7F2E9]/70 leading-relaxed">
                Enter your BAGABAY order number and the email address or 10-digit mobile number used at checkout to verify and check your order status.
              </p>

              <form onSubmit={handleTrackOrder} className="space-y-3">
                <div>
                  <label htmlFor="account-order-lookup" className="block text-xs font-semibold mb-1.5">
                    Order Number
                  </label>
                  <input
                    id="account-order-lookup"
                    type="text"
                    required
                    maxLength={20}
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value)}
                    placeholder="BB2612XXXXXX"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#302925] border border-[#F7F2E9]/25 text-sm font-semibold uppercase text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
                <div>
                  <label htmlFor="account-order-contact" className="block text-xs font-semibold mb-1.5">
                    Checkout Email or Mobile Number
                  </label>
                  <input
                    id="account-order-contact"
                    type="text"
                    required
                    maxLength={120}
                    value={trackContact}
                    onChange={(e) => setTrackContact(e.target.value)}
                    placeholder="you@example.in or 9876543210"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#302925] border border-[#F7F2E9]/25 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus:outline-none focus:border-[#D8BE91]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="w-full h-11 rounded-[10px] bg-[#D8BE91] text-[#231F1C] text-xs font-bold tracking-wider uppercase hover:bg-[#71342F] hover:text-[#F7F2E9] transition-colors"
                >
                  {trackLoading ? 'Verifying...' : 'Check Order Status'}
                </button>
              </form>

              {trackError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#F7F2E9] bg-[#71342F] rounded-[10px] p-3"
                >
                  {trackError}
                </p>
              )}

              {trackResult && (
                <div className="bg-[#302925] border border-[#D8BE91]/50 rounded-[14px] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#F7F2E9]">
                      #{trackResult.orderNumber}
                    </span>
                    <span className="font-bold text-[#D8BE91] capitalize">
                      {trackResult.status === 'synced_to_qikink'
                        ? 'Preparing Print'
                        : trackResult.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[#F7F2E9]/80">
                    {trackResult.items
                      .map((i) => `${i.quantity}× ${i.title} (${i.size}")`)
                      .join(', ')}
                  </p>
                  <p className="font-semibold text-[#F7F2E9]/65 tabular-nums pt-1 border-t border-[#F7F2E9]/12">
                    Total {formatInr(trackResult.totalInr)} · {trackResult.gateway}
                     {trackResult.shipment && <span className="block mt-2">{trackResult.shipment.carrier} · Tracking / AWB: {trackResult.shipment.trackingNumber}</span>}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
