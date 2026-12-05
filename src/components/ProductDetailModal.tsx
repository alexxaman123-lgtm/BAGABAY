import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { ArtworkImage } from './ArtworkImage';

interface ProductDetailModalProps {
  product: Product | null;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onClose: () => void;
  onAddToCart: (productId: string, size: PrintSizeKey, quantity: number) => void;
}

const SIZE_ORDER: PrintSizeKey[] = ['8x12', '16x20', '20x30'];

interface MockupSlide {
  id: 'angle' | 'closeup' | 'room1' | 'room2';
  label: string;
  shortLabel: string;
  caption: string;
  src: string;
  alt: string;
}

export function ProductDetailModal({
  product,
  isWishlisted = false,
  onToggleWishlist,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState<PrintSizeKey>('16x20');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activeMockupIdx, setActiveMockupIdx] = useState(0);

  useEffect(() => {
    setSelectedSize('16x20');
    setQuantity(1);
    setAddedFeedback(false);
    setActiveMockupIdx(0);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setActiveMockupIdx((prev) => (prev + 1) % 4);
      if (e.key === 'ArrowLeft') setActiveMockupIdx((prev) => (prev + 3) % 4);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const mockupSlides: MockupSlide[] = [
    {
      id: 'angle',
      label: 'Angled View',
      shortLabel: 'Angled',
      caption: 'Full gallery-wrapped stretched canvas with sleek 0.75" slim wrapped edges',
      src: product.studioAngleUrl || product.imageUrl,
      alt: `${product.title} stretched canvas angled view on clean white studio surface`,
    },
    {
      id: 'closeup',
      label: 'Corner Detail',
      shortLabel: 'Corner',
      caption: 'Close-up of crisp corner fold and continuous artwork stretched around slim sides',
      src: product.studioCloseupUrl || product.imageUrl,
      alt: `${product.title} stretched canvas close-up corner view showing slim wrapped side edge`,
    },
    {
      id: 'room1',
      label: 'Living Room',
      shortLabel: 'Living Room',
      caption: 'Mounted realistically on a modern living room wall with slim profile shadow',
      src: product.roomMockupUrl || product.imageUrl,
      alt: `${product.title} stretched canvas mounted on a modern living room wall`,
    },
    {
      id: 'room2',
      label: 'Lounge Wall',
      shortLabel: 'Lounge',
      caption: 'Styled in a contemporary lounge space above a fluted white-oak credenza',
      src: product.roomMockup2Url || product.imageUrl,
      alt: `${product.title} stretched canvas mounted on a modern lounge wall`,
    },
  ];

  const activeMockup = mockupSlides[activeMockupIdx] ?? mockupSlides[0];
  const variant = product.variants[selectedSize];
  const sizeSpec = PRINT_SIZE_SPECS[selectedSize];

  const handleAdd = () => {
    onAddToCart(product.id, selectedSize, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A0A0C]/85 p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl max-h-[94vh] sm:max-h-[90vh] bg-[#0A0A0C] text-[#FFFFFF] border-2 border-[#FFDA24] sm:rounded-[20px] shadow-[8px_8px_0_#7C3AED] overflow-y-auto flex flex-col my-auto">
        <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2">
          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              aria-pressed={isWishlisted}
              className="w-11 h-11 rounded-full bg-[#141418]/90 border-2 border-[#FFFFFF]/25 flex items-center justify-center hover:border-[#FFDA24] transition-colors"
            >
              <Heart
                className={`w-4 h-4 ${
                  isWishlisted ? 'fill-[#EF302B] text-[#EF302B]' : 'text-[#FFFFFF]'
                }`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close artwork details"
            className="w-11 h-11 rounded-full bg-[#FFDA24] text-[#0A0A0C] border-2 border-[#0A0A0C] flex items-center justify-center hover:bg-[#EF302B] hover:text-[#FFFFFF] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Left Stretched-Canvas 4-Mockup Gallery (2 White Studio + 2 Modern Room Walls) */}
          <div className="md:col-span-7 bg-[#141418] border-b-2 md:border-b-0 md:border-r-2 border-[#FFFFFF]/12 flex flex-col justify-between">
            <div className="relative w-full aspect-[4/3] bg-[#F2F3F5] overflow-hidden">
              <ArtworkImage
                key={activeMockup.src}
                src={activeMockup.src}
                alt={activeMockup.alt}
                category={product.category}
                loading="eager"
                className="w-full h-full object-cover"
              />

              {/* Subtle bottom gradient scrim for legible caption across both bright studio & room scenes */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0A0A0C]/80 via-[#0A0A0C]/35 to-transparent"
              />

              {/* Prev / Next Mockup Controls */}
              <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  onClick={() =>
                    setActiveMockupIdx((prev) => (prev - 1 + mockupSlides.length) % mockupSlides.length)
                  }
                  aria-label="Previous mockup view"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-[#0A0A0C]/75 hover:bg-[#FFDA24] text-[#FFFFFF] hover:text-[#0A0A0C] border border-[#FFFFFF]/25 flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMockupIdx((prev) => (prev + 1) % mockupSlides.length)}
                  aria-label="Next mockup view"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-[#0A0A0C]/75 hover:bg-[#FFDA24] text-[#FFFFFF] hover:text-[#0A0A0C] border border-[#FFFFFF]/25 flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                <p className="text-xs text-[#FFFFFF]/95 font-medium leading-snug">
                  {activeMockup.caption}
                </p>
                <span className="text-[11px] font-bold text-[#FFDA24] tabular-nums whitespace-nowrap shrink-0">
                  {activeMockupIdx + 1} / {mockupSlides.length}
                </span>
              </div>
            </div>

            {/* 4-Mockup Thumbnail Switcher (2 White Studio + 2 Modern Room Walls) */}
            <div
              role="tablist"
              aria-label={`Stretched canvas mockup views for ${product.title}`}
              className="p-3 sm:p-4 bg-[#111116] border-t border-[#FFFFFF]/10 grid grid-cols-4 gap-2 sm:gap-2.5"
            >
              {mockupSlides.map((slide, idx) => {
                const isActive = idx === activeMockupIdx;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={slide.label}
                    onClick={() => setActiveMockupIdx(idx)}
                    className={`flex flex-col gap-1.5 p-1.5 rounded-[10px] border-2 text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#1B1B23] border-[#FFDA24] text-[#FFFFFF]'
                        : 'bg-[#0E0E13] border-[#FFFFFF]/12 text-[#FFFFFF]/70 hover:border-[#FFFFFF]/35 hover:text-[#FFFFFF]'
                    }`}
                  >
                    <div className="w-full aspect-[4/3] rounded-[6px] overflow-hidden bg-[#F2F3F5]">
                      <ArtworkImage
                        src={slide.src}
                        alt={slide.label}
                        category={product.category}
                        loading="eager"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[11px] font-bold leading-tight text-center truncate w-full">
                      {slide.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Purchase Details */}
          <div className="md:col-span-5 p-5 sm:p-7 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#FFFFFF]/70 mb-2 pr-20 md:pr-14">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFDA24] font-semibold">{product.zodiacSign}</span>
              </div>

              <h2
                id="pdp-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FFFFFF] leading-tight"
              >
                {product.title}
              </h2>
              <p className="font-editorial-italic text-base text-[#EF302B] mt-1">
                {product.subtitle}
              </p>

              <div className="mt-4 pb-4 border-b border-[#FFFFFF]/15 flex items-baseline justify-between gap-3">
                <span className="font-display text-2xl sm:text-3xl font-bold text-[#FFDA24] tabular-nums">
                  {formatInr(variant.priceInr)}
                </span>
                <span className="text-xs text-[#FFFFFF]/65 whitespace-nowrap">
                  Stretched Canvas · Ready to Hang
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#FFFFFF]/80 mt-4">
                {product.description}
              </p>

              {/* Canvas Size Selector */}
              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold tracking-[0.1em] uppercase text-[#FFFFFF]">
                    Select Canvas Size
                  </span>
                  <span className="text-xs font-medium text-[#FFFFFF]/65 tabular-nums">
                    {sizeSpec.dimensionsCm}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {SIZE_ORDER.map((sizeKey) => {
                    const v = product.variants[sizeKey];
                    const active = selectedSize === sizeKey;
                    return (
                      <button
                        key={sizeKey}
                        type="button"
                        onClick={() => setSelectedSize(sizeKey)}
                        className={`min-h-[58px] px-2.5 py-2 rounded-[12px] border-2 text-left transition-all ${
                          active
                            ? 'bg-[#7C3AED] text-[#FFFFFF] border-[#FFDA24] shadow-[3px_3px_0_#FFDA24]'
                            : 'bg-[#141418] text-[#FFFFFF] border-[#FFFFFF]/20 hover:border-[#FFDA24]'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold whitespace-nowrap">
                          {v.label}
                        </div>
                        <div
                          className={`text-xs font-semibold mt-0.5 tabular-nums ${
                            active ? 'text-[#FFDA24]' : 'text-[#FFFFFF]/70'
                          }`}
                        >
                          {formatInr(v.priceInr)}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#FFFFFF]/65 mt-3 leading-relaxed">{product.paperSpec}</p>
              </div>
            </div>

            {/* Desktop Quantity & Primary CTA */}
            <div className="hidden sm:flex pt-4 border-t border-[#FFFFFF]/15 flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-[12px] border-2 border-[#FFFFFF]/25 bg-[#141418] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-10 h-12 flex items-center justify-center text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-9 text-center text-sm font-bold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    aria-label="Increase quantity"
                    className="w-10 h-12 flex items-center justify-center text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex-1 h-12 px-5 rounded-[12px] border-2 border-[#0A0A0C] bg-[#EF302B] hover:bg-[#FFDA24] text-[#FFFFFF] hover:text-[#0A0A0C] font-bold text-sm flex items-center justify-center gap-2 shadow-[4px_4px_0_#FFDA24] transition-colors whitespace-nowrap"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to Cart</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to Cart · {formatInr(variant.priceInr * quantity)}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-[#FFFFFF]/65">
                Auto-discounts up to 15% off · Free India delivery above ₹1,499
              </p>
            </div>
          </div>
        </div>

        {/* Sticky Mobile Bottom Add to Cart Bar (< sm) */}
        <div className="sm:hidden sticky bottom-0 z-20 bg-[#141418] border-t-2 border-[#FFDA24] px-4 py-3 flex items-center gap-3">
          <div className="inline-flex items-center rounded-[10px] border-2 border-[#FFFFFF]/25 bg-[#0A0A0C] shrink-0 overflow-hidden">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="w-10 h-11 flex items-center justify-center text-[#FFFFFF]"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-7 text-center text-xs font-bold tabular-nums">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              aria-label="Increase quantity"
              className="w-10 h-11 flex items-center justify-center text-[#FFFFFF]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="flex-1 h-11 px-4 rounded-[10px] border-2 border-[#0A0A0C] bg-[#EF302B] text-[#FFFFFF] text-xs font-bold flex items-center justify-center gap-2 shadow-[3px_3px_0_#FFDA24] whitespace-nowrap"
          >
            {addedFeedback ? (
              <>
                <Check className="w-4 h-4 text-[#FFDA24]" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4 text-[#FFDA24]" />
                <span>Add to Cart · {formatInr(variant.priceInr * quantity)}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
