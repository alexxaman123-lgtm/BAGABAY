import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Product, ZodiacCategory as ProductCategory } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { ArtworkImage } from './ArtworkImage';
import { MixedHeadline } from './motion/MixedHeadline';

interface ShopCatalogModalProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Astrological Artworks',
  'Religious Artworks',
  'God Artworks',
];

export function ShopCatalogModal({
  open,
  products,
  onClose,
  onSelectProduct,
}: ShopCatalogModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const visibleProducts =
    selectedCategory === 'All'
      ? products
      : products.filter((p) => p.category === selectedCategory);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0A0C]/85 flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Shop BagaBay Artworks Collection"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-6xl max-h-[94vh] bg-[#0A0A0C] text-[#FFFFFF] border-2 border-[#FFDA24] sm:rounded-[20px] shadow-[8px_8px_0_#7C3AED] overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-4 sm:px-8 py-4 sm:py-5 bg-[#FFDA24] text-[#0A0A0C] border-b-2 border-[#0A0A0C] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <MixedHeadline
              as="h2"
              size="compact"
              layout="inline"
              trigger="mount"
              animKey={selectedCategory}
              uprightText={selectedCategory === 'All' ? 'All' : selectedCategory.replace(' Artworks', '')}
              italicText="canvases."
              uprightClass="text-[#0A0A0C]"
              italicClass="text-[#EF302B]"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close collection shop"
            className="w-11 h-11 rounded-full bg-[#0A0A0C] text-[#FFDA24] border-2 border-[#0A0A0C] flex items-center justify-center hover:bg-[#EF302B] hover:text-[#FFFFFF] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Collection Filter Tabs */}
        <div className="px-4 sm:px-8 py-3.5 bg-[#141418] border-b border-[#FFFFFF]/15">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold border-2 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#FFDA24] text-[#0A0A0C] border-[#FFDA24]'
                      : 'bg-[#0A0A0C] text-[#FFFFFF] border-[#FFFFFF]/25 hover:border-[#FFDA24]'
                  }`}
                >
                  {cat === 'All' ? 'All Canvases' : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-[#0A0A0C]">
          {visibleProducts.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display font-bold text-xl text-[#FFFFFF]">
                No canvases in this collection yet
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className="mt-4 min-h-[44px] px-5 bg-[#FFDA24] text-[#0A0A0C] text-sm font-bold rounded-lg hover:bg-[#EF302B] hover:text-[#FFFFFF] transition-colors"
              >
                Show All Canvases
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
              {visibleProducts.map((product) => {
                const startPrice = Math.min(
                  product.variants['8x12'].priceInr,
                  product.variants['16x20'].priceInr,
                  product.variants['20x30'].priceInr
                );
                return (
                  <article key={product.id} className="group">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectProduct(product);
                      }}
                      className="w-full text-left block focus-visible:outline-2"
                    >
                      <div className="aspect-square rounded-[14px] overflow-hidden border-2 border-[#FFFFFF]/20 bg-[#FFFFFF] group-hover:border-[#FFDA24] group-hover:shadow-[4px_4px_0_#7C3AED] group-hover:-translate-y-1 transition-all duration-300">
                        <ArtworkImage
                          src={product.imageUrl}
                          alt={product.title}
                          category={product.category}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </div>
                      <h3 className="mt-2.5 text-sm sm:text-base font-semibold text-[#FFFFFF] group-hover:text-[#FFDA24] leading-snug line-clamp-2 transition-colors">
                        {product.title}
                      </h3>
                      <p className="mt-1 text-sm font-bold text-[#FFDA24] tabular-nums">
                        {formatInr(startPrice)}
                      </p>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
