import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  ChevronDown,
  Instagram,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import type { CartItem, PrintSizeKey, Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { SmoothScrollProvider, useSmoothScroll } from './motion/SmoothScrollProvider';
import { MixedHeadline } from './motion/MixedHeadline';
import { RotatingText } from './motion/RotatingText';
import { AnimatedContent } from './motion/AnimatedContent';
import { MagneticButton } from './motion/MagneticButton';
import { VantaBackground } from './motion/VantaBackground';
import { TopHeroCarousel } from './TopHeroCarousel';
import { HeroSlideshow } from './HeroSlideshow';
import { BrandMarquee } from './BrandMarquee';
import { FourPointStar, RadiantSunDoodle, SaturnDoodle } from './CelestialDoodles';
import { ArtworkImage } from './ArtworkImage';
import { ProductDetailModal } from './ProductDetailModal';
import { CartCheckoutDrawer } from './CartCheckoutDrawer';
import { AccountDrawer, SearchOverlay } from './AccountSearchOverlays';
import { ShopCatalogModal } from './ShopCatalogModal';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
}

const WISHLIST_STORAGE_KEY = 'bagabay_wishlist_ids_v1';

const ANNOUNCEMENT_PHRASES = [
  'Free delivery across India above ₹1,499',
  '15% off astrological bundles above ₹2,500',
  "Mercury might be in retrograde. Your decor doesn't have to be.",
];

function StorefrontInner({ products, loading }: StorefrontViewProps) {
  const { scrollToTarget } = useSmoothScroll();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((id) => typeof id === 'string');
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [openFooterGroup, setOpenFooterGroup] = useState<string | null>(null);

  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage write errors
    }
  }, [wishlistIds]);

  // Playful GSAP animation for mobile navigation menu
  useGSAP(
    () => {
      if (!mobileMenuOpen || !mobileMenuRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const items = mobileMenuRef.current.querySelectorAll('[data-mobile-nav-item="true"]');
      gsap.fromTo(
        mobileMenuRef.current,
        { yPercent: -8, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
      gsap.fromTo(
        items,
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.055,
          duration: 0.42,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    },
    { dependencies: [mobileMenuOpen] }
  );

  // Close mobile menu on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const activeProducts = products.filter((p) => p.status === 'active');

  // Showcase 8 primary stretched canvases on the homepage (2 rows of 4 desktop)
  const featuredCanvases = (() => {
    const curated = activeProducts.filter((p) => p.isFeatured);
    const pool = curated.length >= 8 ? curated : activeProducts;
    return pool.slice(0, 8);
  })();

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleAddToCart = (productId: string, size: PrintSizeKey, quantity: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId && i.size === size);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
        return updated;
      }
      return [...prev, { productId, size, quantity }];
    });
    setSelectedProduct(null);
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, size: PrintSizeKey, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId && i.size === size
            ? { ...i, quantity: Math.max(0, i.quantity + delta) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleChangeSize = (
    productId: string,
    oldSize: PrintSizeKey,
    newSize: PrintSizeKey
  ) => {
    if (oldSize === newSize) return;
    setCart((prev) => {
      const moving = prev.find((i) => i.productId === productId && i.size === oldSize);
      if (!moving) return prev;
      const withoutOld = prev.filter((i) => !(i.productId === productId && i.size === oldSize));
      const existingNew = withoutOld.find((i) => i.productId === productId && i.size === newSize);
      if (existingNew) {
        return withoutOld.map((i) =>
          i.productId === productId && i.size === newSize
            ? { ...i, quantity: i.quantity + moving.quantity }
            : i
        );
      }
      return [...withoutOld, { ...moving, size: newSize }];
    });
  };

  const handleRemoveItem = (productId: string, size: PrintSizeKey) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size)));
  };

  const openShopAll = () => {
    setShopModalOpen(true);
  };

  return (
    <div id="top" className="min-h-screen bg-[#0A0A0C] text-[#FFFFFF]">
      {/* SECTION A — Announcement Strip + Sticky Black Navigation Bar */}
      <div className="bg-[#7C3AED] text-[#FFFFFF] h-9 px-4 flex items-center justify-center text-center text-xs font-semibold tracking-wide border-b border-[#0A0A0C]">
        <RotatingText phrases={ANNOUNCEMENT_PHRASES} intervalMs={4000} />
      </div>

      <header className="sticky top-0 z-30 h-16 bg-[#0A0A0C]/95 backdrop-blur-sm border-b border-[#FFDA24]/25">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-12 h-full flex items-center justify-between gap-4">
          {/* Mobile Left: Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden w-11 h-11 -ml-2 flex items-center justify-center text-[#FFFFFF] hover:text-[#FFDA24] transition-colors shrink-0"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* Brand Wordmark (centered on mobile, left on desktop) */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#FFFFFF] whitespace-nowrap shrink-0"
          >
            <span>BagaBay</span>
            <FourPointStar className="w-4 h-4 text-[#FFDA24]" fill="#FFDA24" />
          </a>

          {/* Desktop Center Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-8 text-sm font-semibold text-[#FFFFFF]"
          >
            <button
              type="button"
              onClick={openShopAll}
              className="nav-link-underline py-1 hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
            >
              Shop
            </button>
            <a
              href="#featured-artworks"
              onClick={(e) => {
                e.preventDefault();
                scrollToTarget('#featured-artworks');
              }}
              className="nav-link-underline py-1 hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
            >
              Featured
            </a>
            <a
              href="#mid-showcase"
              onClick={(e) => {
                e.preventDefault();
                scrollToTarget('#mid-showcase');
              }}
              className="nav-link-underline py-1 hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
            >
              Showcase
            </a>
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                scrollToTarget('#about');
              }}
              className="nav-link-underline py-1 hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search artworks"
              className="hidden lg:flex w-10 h-10 rounded-full items-center justify-center text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label={`Open account and wishlist (${wishlistIds.length} saved)`}
              className="hidden lg:flex relative w-10 h-10 rounded-full items-center justify-center text-[#FFFFFF] hover:bg-[#7C3AED] hover:text-[#FFFFFF] transition-colors"
            >
              <User className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-bold text-[#FFDA24] leading-none">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="h-10 px-3 sm:px-4 rounded-full bg-[#FFDA24] text-[#0A0A0C] hover:bg-[#EF302B] hover:text-[#FFFFFF] flex items-center gap-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Playful GSAP Animated Mobile Menu */}
      {mobileMenuOpen && (
        <div
          ref={mobileMenuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="lg:hidden fixed inset-x-0 top-[100px] bottom-0 z-40 bg-[#0A0A0C] text-[#FFFFFF] border-t-2 border-[#FFDA24] p-6 flex flex-col justify-between overflow-y-auto"
        >
          <nav className="space-y-3">
            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                openShopAll();
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#FFDA24] text-[#0A0A0C] border-2 border-[#0A0A0C] shadow-[4px_4px_0_#EF302B] flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>Shop All Artworks</span>
              <ArrowRight className="w-5 h-5 text-[#0A0A0C]" />
            </button>

            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                scrollToTarget('#featured-artworks');
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#141418] text-[#FFFFFF] border-2 border-[#7C3AED] shadow-[4px_4px_0_#7C3AED] flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>Featured Canvases</span>
              <ArrowRight className="w-5 h-5 text-[#FFDA24]" />
            </button>

            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                scrollToTarget('#mid-showcase');
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#141418] text-[#FFFFFF] border-2 border-[#EF302B] shadow-[4px_4px_0_#EF302B] flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>Showcase</span>
              <ArrowRight className="w-5 h-5 text-[#EF302B]" />
            </button>

            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                scrollToTarget('#about');
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#141418] text-[#FFFFFF] border-2 border-[#FFDA24]/45 flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>About BagaBay</span>
              <ArrowRight className="w-5 h-5 text-[#FFDA24]" />
            </button>

            <div data-mobile-nav-item="true" className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="min-h-[48px] px-4 rounded-[12px] bg-[#7C3AED] text-[#FFFFFF] font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4 text-[#FFDA24]" />
                <span>Search</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAccountOpen(true);
                }}
                className="min-h-[48px] px-4 rounded-[12px] bg-[#EF302B] text-[#FFFFFF] font-semibold text-sm flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4 text-[#FFDA24]" />
                <span>Account</span>
              </button>
            </div>
          </nav>

          <p className="text-xs font-semibold text-[#FFDA24]/80 pt-6">
            A little cosmic. A lot iconic.
          </p>
        </div>
      )}

      <main>
        {/* SECTION B — Top Full-Width Shopify Right-to-Left Hero Slideshow */}
        <TopHeroCarousel
          onExploreArtworks={() => scrollToTarget('#featured-artworks')}
          onShopCollection={openShopAll}
        />

        {/* SECTION C — Compact Animated Brand Marquee */}
        <BrandMarquee />

        {/* SECTION D — Mid-Page 3-Slide Color-Blocked Editorial Slideshow (Yellow / Red / Purple) */}
        <HeroSlideshow
          onExploreArtworks={() => scrollToTarget('#featured-artworks')}
          onShopCollection={openShopAll}
        />

        {/* SECTION F — Featured Stretched Canvases (8 Primary Designs, 2-Column Mobile, Square Studio Cards) */}
        <section
          id="featured-artworks"
          aria-labelledby="featured-heading"
          className="scroll-mt-20 bg-[#0A0A0C] text-[#FFFFFF] py-12 sm:py-16 lg:py-20 border-b border-[#FFDA24]/20"
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7 sm:mb-10">
              <div>
                <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#FFDA24] mb-1.5">
                  Gallery-wrapped stretched canvases
                </p>
                <MixedHeadline
                  as="h2"
                  id="featured-heading"
                  size="section"
                  layout="inline"
                  uprightText="The stars have"
                  italicText="good taste."
                  uprightClass="text-[#FFFFFF]"
                  italicClass="text-[#EF302B]"
                />
              </div>
              <p className="text-sm text-[#FFFFFF]/70 max-w-xs">
                Stretched on solid pinewood and ready to hang. Tap any canvas to choose your size.
              </p>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                  <div
                    key={idx}
                    className="aspect-square rounded-[16px] bg-[#141418] animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <AnimatedContent distance={22}>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                  {featuredCanvases.map((product, idx) => {
                    const startPrice = Math.min(
                      product.variants['8x12'].priceInr,
                      product.variants['16x20'].priceInr,
                      product.variants['20x30'].priceInr
                    );
                    const hoverShadow =
                      idx % 3 === 0
                        ? 'group-hover:shadow-[6px_6px_0_#FFDA24] group-hover:border-[#FFDA24]'
                        : idx % 3 === 1
                          ? 'group-hover:shadow-[6px_6px_0_#EF302B] group-hover:border-[#EF302B]'
                          : 'group-hover:shadow-[6px_6px_0_#7C3AED] group-hover:border-[#7C3AED]';

                    return (
                      <article key={product.id} className="group">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="w-full text-left block focus-visible:outline-2"
                        >
                          <div
                            className={`aspect-square rounded-[16px] overflow-hidden border-2 border-[#FFFFFF]/20 bg-[#FFFFFF] shadow-[4px_4px_0_#141418] group-hover:-translate-y-1.5 transition-all duration-300 ${hoverShadow}`}
                          >
                            <ArtworkImage
                              src={product.imageUrl}
                              alt={product.title}
                              category={product.category}
                              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                            />
                          </div>
                          <h3 className="mt-3 text-sm sm:text-base font-semibold text-[#FFFFFF] group-hover:text-[#FFDA24] leading-snug line-clamp-2 transition-colors">
                            {product.title}
                          </h3>
                          <p className="mt-1 text-sm sm:text-[15px] font-bold text-[#FFDA24] tabular-nums">
                            {formatInr(startPrice)}
                          </p>
                        </button>
                      </article>
                    );
                  })}
                </div>
              </AnimatedContent>
            )}

            <div className="mt-8 sm:mt-10 flex justify-center">
              <MagneticButton
                type="button"
                onClick={openShopAll}
                className="min-h-[48px] px-7 sm:px-9 rounded-full bg-[#FFDA24] hover:bg-[#EF302B] text-[#0A0A0C] hover:text-[#FFFFFF] border-2 border-[#0A0A0C] font-bold text-sm sm:text-[15px] inline-flex items-center gap-2.5 shadow-[4px_4px_0_#7C3AED] transition-colors whitespace-nowrap"
              >
                <span>Shop All {activeProducts.length} Canvases</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
            </div>
          </div>
        </section>

        {/* SECTION G — Compact Cosmic Brand Banner (Vanta.js Interactive WebGL in Purple + Yellow) */}
        <section
          id="about"
          aria-labelledby="cosmic-banner-heading"
          className="scroll-mt-20 relative overflow-hidden bg-[#7C3AED] text-[#FFFFFF] py-14 sm:py-20 border-b border-[#FFDA24]/25"
        >
          <VantaBackground effect="net" color={0xffda24} backgroundColor={0x7c3aed} />

          {/* Subtle legibility veil + playful corner celestial accents */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#0A0A0C]/25"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute top-6 left-8 animate-cosmic-float"
          >
            <SaturnDoodle
              className="w-20 h-14"
              planetColor="#EF302B"
              ringColor="#FFDA24"
              stripeColor="#0A0A0C"
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute bottom-6 right-10 animate-cosmic-float"
          >
            <RadiantSunDoodle className="w-16 h-16" fill="#FFDA24" stroke="#0A0A0C" />
          </div>

          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-8 text-center">
            <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#FFDA24] mb-3">
              A little cosmic · A lot iconic
            </p>

            <MixedHeadline
              as="h2"
              id="cosmic-banner-heading"
              size="banner"
              uprightText="The universe called."
              italicText="Your walls need an upgrade."
              uprightClass="text-[#FFFFFF]"
              italicClass="text-[#FFDA24]"
            />

            <p className="mt-4 text-sm sm:text-base text-[#FFFFFF]/90 max-w-xl mx-auto leading-relaxed">
              Original astrological &amp; devotional stretched canvases designed in-house —
              gallery-wrapped on solid pinewood and delivered ready to hang.
            </p>

            <div className="mt-6 sm:mt-7 flex justify-center">
              <MagneticButton
                type="button"
                onClick={openShopAll}
                className="min-h-[48px] px-7 rounded-full bg-[#FFDA24] hover:bg-[#EF302B] text-[#0A0A0C] hover:text-[#FFFFFF] border-2 border-[#0A0A0C] font-bold text-sm sm:text-[15px] inline-flex items-center gap-2 shadow-[4px_4px_0_#0A0A0C] transition-colors whitespace-nowrap"
              >
                <span>Explore All Canvases</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION H — Compact Black Footer (Collapsible on Mobile) */}
      <footer className="bg-[#0A0A0C] text-[#FFFFFF] py-10 sm:py-14">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#FFFFFF]/15">
            {/* Brand Column */}
            <div className="md:col-span-4 space-y-2.5">
              <div className="inline-flex items-center gap-2 font-display text-2xl font-extrabold text-[#FFFFFF]">
                <span>BagaBay</span>
                <FourPointStar className="w-4 h-4 text-[#FFDA24]" fill="#FFDA24" />
              </div>
              <p className="font-editorial-italic text-lg text-[#FFDA24]">
                Good vibes. Great walls.
              </p>
              <p className="text-xs sm:text-sm text-[#FFFFFF]/65 max-w-xs leading-relaxed">
                Original astrological &amp; devotional gallery-wrapped stretched canvases shipped
                ready to hang across India.
              </p>
            </div>

            {/* Footer Link Groups (Accordion on Mobile, Columns on Desktop) */}
            {[
              {
                id: 'explore',
                title: 'Explore',
                content: (
                  <ul className="space-y-2 text-sm text-[#FFFFFF]/80">
                    <li>
                      <button
                        type="button"
                        onClick={openShopAll}
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        Shop All Artworks
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToTarget('#featured-artworks')}
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        Featured Canvases
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setAccountOpen(true)}
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        Track an Order
                      </button>
                    </li>
                  </ul>
                ),
              },
              {
                id: 'policies',
                title: 'Shipping & Returns',
                content: (
                  <ul className="space-y-2 text-xs sm:text-sm text-[#FFFFFF]/70 leading-relaxed">
                    <li>Free Pan-India delivery above ₹1,499</li>
                    <li>Dispatched in 48 hrs · Prepaid &amp; COD</li>
                    <li>7-day damage replacement guarantee</li>
                  </ul>
                ),
              },
              {
                id: 'connect',
                title: 'Contact & Social',
                content: (
                  <ul className="space-y-2 text-sm text-[#FFFFFF]/80">
                    <li>
                      <a
                        href="mailto:hello@bagabay.in"
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        hello@bagabay.in
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://instagram.com"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 hover:text-[#FFDA24] transition-colors"
                      >
                        <Instagram className="w-4 h-4 text-[#EF302B]" />
                        <span>@bagabay.in</span>
                      </a>
                    </li>
                  </ul>
                ),
              },
            ].map((group) => {
              const isOpen = openFooterGroup === group.id;
              return (
                <div
                  key={group.id}
                  className="md:col-span-2 lg:col-span-2 first:md:col-span-3 border-t md:border-t-0 border-[#FFFFFF]/15 pt-4 md:pt-0"
                >
                  {/* Mobile Collapsible Trigger */}
                  <button
                    type="button"
                    onClick={() => setOpenFooterGroup(isOpen ? null : group.id)}
                    aria-expanded={isOpen}
                    className="md:hidden w-full flex items-center justify-between py-1 text-left font-display font-bold text-base text-[#FFFFFF]"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#FFDA24] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Desktop Heading */}
                  <h3 className="hidden md:block font-display font-bold text-sm tracking-wide uppercase text-[#FFDA24] mb-3">
                    {group.title}
                  </h3>

                  <div className={`${isOpen ? 'block mt-3' : 'hidden'} md:block`}>
                    {group.content}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#FFFFFF]/55">
            <p>© {new Date().getFullYear()} BagaBay. All original artworks reserved.</p>
            <p>Printed &amp; shipped across India</p>
          </div>
        </div>
      </footer>

      {/* Interactive Collection Shop Modal */}
      <ShopCatalogModal
        open={shopModalOpen}
        products={activeProducts}
        onClose={() => setShopModalOpen(false)}
        onSelectProduct={(p) => setSelectedProduct(p)}
      />

      {/* Product Detail Page Modal (with Sticky Mobile Add to Cart) */}
      <ProductDetailModal
        product={selectedProduct}
        isWishlisted={selectedProduct ? wishlistIds.includes(selectedProduct.id) : false}
        onToggleWishlist={toggleWishlist}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Shopping Bag & Checkout Drawer */}
      <CartCheckoutDrawer
        open={cartOpen}
        cart={cart}
        products={products}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onChangeSize={handleChangeSize}
        onRemoveItem={handleRemoveItem}
        onOrderPlaced={() => setCart([])}
      />

      {/* Search Overlay */}
      <SearchOverlay
        open={searchOpen}
        products={activeProducts}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={(p) => setSelectedProduct(p)}
        onQuickAdd={(productId, size) => handleAddToCart(productId, size || '16x20', 1)}
      />

      {/* Account, Wishlist & Live Order Lookup Drawer */}
      <AccountDrawer
        open={accountOpen}
        products={activeProducts}
        wishlistIds={wishlistIds}
        onClose={() => setAccountOpen(false)}
        onToggleWishlist={toggleWishlist}
        onSelectProduct={(p) => setSelectedProduct(p)}
        onQuickAdd={(productId, size) => handleAddToCart(productId, size || '16x20', 1)}
      />
    </div>
  );
}

export function StorefrontView(props: StorefrontViewProps) {
  return (
    <SmoothScrollProvider>
      <StorefrontInner {...props} />
    </SmoothScrollProvider>
  );
}
