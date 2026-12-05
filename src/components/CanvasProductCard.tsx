import { useState } from 'react';
import { Check, Eye, Heart, ShoppingBag } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { ArtworkImage } from './ArtworkImage';

const SIZE_ORDER: PrintSizeKey[] = ['8x12', '16x20', '20x30'];

interface CanvasProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onOpenProduct?: (product: Product) => void;
  onAddToCart: (productId: string, size: PrintSizeKey, quantity: number) => void;
}

/**
 * Direct-buy canvas card: displays ONLY the pure artwork design (zero background)
 * on the storefront grid. Clicking the artwork or title opens the Product Detail Page
 * with Modern Room & Gallery Wall stretched-canvas mockups, while inline size buttons
 * and Add to Cart allow instant one-click cart additions directly from the card.
 */
export function CanvasProductCard({
  product,
  isWishlisted = false,
  onToggleWishlist,
  onOpenProduct,
  onAddToCart,
}: CanvasProductCardProps) {
  const [selectedSize, setSelectedSize] = useState<PrintSizeKey>('8x12');
  const [justAdded, setJustAdded] = useState(false);

  const variant = product.variants[selectedSize];
  const sizeSpec = PRINT_SIZE_SPECS[selectedSize];

  const handleDirectAdd = () => {
    onAddToCart(product.id, selectedSize, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <article
      data-artwork-card="true"
      className="group flex flex-col justify-between will-change-transform"
    >
      <div>
        {/* Pure Design Artwork Only (Zero Background) — click to open Product Page mockups */}
        <div className="relative aspect-square bg-transparent flex items-center justify-center group-hover:-translate-y-1 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
          <button
            type="button"
            onClick={() => onOpenProduct?.(product)}
            aria-label={`View stretched canvas room and wall mockups for ${product.title}`}
            className="w-full h-full flex items-center justify-center bg-transparent focus-visible:outline-2 focus-visible:outline-[#FFDA24] rounded-[6px] cursor-pointer"
          >
            <ArtworkImage
              src={product.imageUrl}
              alt={product.title}
              category={product.category}
              className="max-w-full max-h-full w-auto h-auto object-contain transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
            />
          </button>

          {onOpenProduct && (
            <button
              type="button"
              onClick={() => onOpenProduct(product)}
              aria-label={`Open room mockups for ${product.title}`}
              className="absolute bottom-2 left-2 px-2.5 py-1 rounded-[6px] bg-[#0A0A0C]/85 text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C] border border-[#FFFFFF]/15 text-[11px] font-semibold inline-flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Room Mockups</span>
            </button>
          )}

          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={
                isWishlisted
                  ? `Remove ${product.title} from wishlist`
                  : `Save ${product.title} to wishlist`
              }
              aria-pressed={isWishlisted}
              className="absolute top-2 right-2 w-9 h-9 rounded-full bg-[#0A0A0C]/75 hover:bg-[#0A0A0C] border border-[#FFFFFF]/15 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
            >
              <Heart
                className={`w-4 h-4 ${
                  isWishlisted ? 'fill-[#EF302B] text-[#EF302B]' : 'text-[#FFFFFF]/85'
                }`}
              />
            </button>
          )}
        </div>

        {/* Title (clickable to open Product Page) & Live Price */}
        <div className="mt-3">
          <h3 className="text-sm sm:text-[15px] font-semibold text-[#FFFFFF] leading-snug line-clamp-2 min-h-[2.5rem]">
            <button
              type="button"
              onClick={() => onOpenProduct?.(product)}
              className="text-left hover:text-[#FFDA24] transition-colors cursor-pointer"
            >
              {product.title}
            </button>
          </h3>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-base sm:text-lg font-bold text-[#FFDA24] tabular-nums">
              {formatInr(variant.priceInr)}
            </p>
            <span className="text-[11px] text-[#FFFFFF]/55 tabular-nums whitespace-nowrap">
              {sizeSpec.dimensionsCm}
            </span>
          </div>
        </div>
      </div>

      {/* Inline Size Picker + Direct Add to Cart */}
      <div className="mt-3 space-y-2">
        <div
          role="group"
          aria-label={`Select canvas size for ${product.title}`}
          className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#111116] border border-[#FFFFFF]/12"
        >
          {SIZE_ORDER.map((sizeKey) => {
            const active = selectedSize === sizeKey;
            const spec = PRINT_SIZE_SPECS[sizeKey];
            const v = product.variants[sizeKey];
            return (
              <button
                key={sizeKey}
                type="button"
                disabled={!v.inStock}
                onClick={() => setSelectedSize(sizeKey)}
                aria-pressed={active}
                aria-label={`${spec.label} (${formatInr(v.priceInr)}) for ${product.title}`}
                className={`min-h-[34px] px-1 rounded-[7px] text-[11px] sm:text-xs font-bold tabular-nums transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#FFDA24] text-[#0A0A0C] shadow-sm'
                    : 'text-[#FFFFFF]/75 hover:text-[#FFFFFF] hover:bg-[#FFFFFF]/8'
                }`}
              >
                {spec.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleDirectAdd}
          aria-label={`Add ${product.title} (${sizeSpec.label}) to cart`}
          className={`w-full min-h-[42px] px-3 rounded-[10px] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            justAdded
              ? 'bg-[#7C3AED] text-[#FFFFFF]'
              : 'bg-[#EF302B] hover:bg-[#FFDA24] text-[#FFFFFF] hover:text-[#0A0A0C]'
          }`}
        >
          {justAdded ? (
            <>
              <Check className="w-4 h-4 shrink-0" />
              <span>Added to Cart</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>Add to Cart</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
