import { useEffect, useState } from 'react';
import { Check, Heart, Minus, Plus, ShoppingBag, X } from 'lucide-react';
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

  useEffect(() => {
    setSelectedSize('16x20');
    setQuantity(1);
    setAddedFeedback(false);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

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
              className="w-11 h-11 rounded-full bg-[#141418] border-2 border-[#FFFFFF]/25 flex items-center justify-center hover:border-[#FFDA24] transition-colors"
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
          {/* Left Stretched Canvas Preview */}
          <div className="md:col-span-6 bg-[radial-gradient(circle_at_58%_42%,#2E2E3A_0%,#1D1D26_68%,#15151C_100%)] border-b-2 md:border-b-0 md:border-r-2 border-[#FFFFFF]/12 aspect-square md:aspect-auto md:min-h-[540px] p-6 sm:p-10 relative flex items-center justify-center">
            <ArtworkImage
              src={product.imageUrl}
              alt={`${product.title} gallery-wrapped stretched canvas`}
              category={product.category}
              loading="eager"
              className="w-full h-full object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.55)]"
            />
          </div>

          {/* Right Purchase Details (Specs live on PDP, keeping homepage clean) */}
          <div className="md:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#FFFFFF]/70 mb-2.5 pr-20 md:pr-12">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFDA24] font-semibold">{product.zodiacSign}</span>
              </div>

              <h2
                id="pdp-title"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#FFFFFF] leading-tight"
              >
                {product.title}
              </h2>
              <p className="font-editorial-italic text-base sm:text-lg text-[#EF302B] mt-1">
                {product.subtitle}
              </p>

              <div className="mt-4 pb-4 border-b border-[#FFFFFF]/15 flex items-baseline gap-3">
                <span className="font-display text-2xl sm:text-3xl font-bold text-[#FFDA24] tabular-nums">
                  {formatInr(variant.priceInr)}
                </span>
                <span className="text-xs text-[#FFFFFF]/65">
                  Gallery-wrapped stretched canvas · Ready to hang
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#FFFFFF]/80 mt-4">
                {product.description}
              </p>

              {/* Canvas Size Selector */}
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold tracking-[0.1em] uppercase text-[#FFFFFF]">
                    Select Canvas Size
                  </span>
                  <span className="text-xs font-medium text-[#FFFFFF]/65 tabular-nums">
                    {sizeSpec.dimensionsCm}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {SIZE_ORDER.map((sizeKey) => {
                    const v = product.variants[sizeKey];
                    const active = selectedSize === sizeKey;
                    return (
                      <button
                        key={sizeKey}
                        type="button"
                        onClick={() => setSelectedSize(sizeKey)}
                        className={`min-h-[60px] px-3 py-2.5 rounded-[12px] border-2 text-left transition-all ${
                          active
                            ? 'bg-[#7C3AED] text-[#FFFFFF] border-[#FFDA24] shadow-[3px_3px_0_#FFDA24]'
                            : 'bg-[#141418] text-[#FFFFFF] border-[#FFFFFF]/20 hover:border-[#FFDA24]'
                        }`}
                      >
                        <div className="text-sm font-bold whitespace-nowrap">{v.label}</div>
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
                <p className="text-xs text-[#FFFFFF]/65 mt-3">{product.paperSpec}</p>
              </div>
            </div>

            {/* Desktop Quantity & Primary CTA */}
            <div className="hidden sm:flex pt-5 border-t border-[#FFFFFF]/15 flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-[12px] border-2 border-[#FFFFFF]/25 bg-[#141418] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-12 flex items-center justify-center text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    aria-label="Increase quantity"
                    className="w-11 h-12 flex items-center justify-center text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex-1 h-12 px-6 rounded-[12px] border-2 border-[#0A0A0C] bg-[#EF302B] hover:bg-[#FFDA24] text-[#FFFFFF] hover:text-[#0A0A0C] font-bold text-sm flex items-center justify-center gap-2 shadow-[4px_4px_0_#FFDA24] transition-colors whitespace-nowrap"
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
                15% off astrological bundles above ₹2,500 · Free India delivery above ₹1,499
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
