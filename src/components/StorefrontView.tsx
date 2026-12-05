import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
import { SmoothScrollProvider, useSmoothScroll } from './motion/SmoothScrollProvider';
import { MixedHeadline } from './motion/MixedHeadline';
import { MagneticButton } from './motion/MagneticButton';
import { VantaBackground } from './motion/VantaBackground';
import { MascotPosterHero } from './MascotPosterHero';
import { TopHeroCarousel } from './TopHeroCarousel';
import { HeroSlideshow } from './HeroSlideshow';
import { BrandMarquee } from './BrandMarquee';
import { FourPointStar, RadiantSunDoodle, SaturnDoodle } from './CelestialDoodles';
import { CanvasProductCard } from './CanvasProductCard';
import { ProductDetailModal } from './ProductDetailModal';
import { CartCheckoutDrawer } from './CartCheckoutDrawer';
import { AccountDrawer, SearchOverlay } from './AccountSearchOverlays';
import { ShopCatalogModal } from './ShopCatalogModal';
import { INFO_PAGES, type InfoPageSlug } from '../data/legalPages';

gsap.registerPlugin(ScrollTrigger);

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  onNavigatePage: (slug: InfoPageSlug) => void;
}

const WISHLIST_STORAGE_KEY = 'bagabay_wishlist_ids_v1';

const TOP_PROMO_REPEATS = [
  'GET 15% OFF ON ORDERS ABOVE ₹2500',
  'FREE DELIVERY ACROSS INDIA ABOVE ₹1499',
  'GET 15% OFF ON ORDERS ABOVE ₹2500',
  'READY-TO-HANG STRETCHED CANVASES',
  'GET 15% OFF ON ORDERS ABOVE ₹2500',
];

function StorefrontInner({ products, loading, onNavigatePage }: StorefrontViewProps) {
  const { scrollToTarget } = useSmoothScroll();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((id): id is string => typeof id === 'string' && /^[a-z0-9_-]{3,80}$/i.test(id))
            .slice(0, 50);
        }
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
  const [headerScrolled, setHeaderScrolled] = useState(false);

  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const cartBadgeRef = useRef<HTMLSpanElement | null>(null);
  const featuredGridRef = useRef<HTMLDivElement | null>(null);
  const cosmicBannerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setHeaderScrolled(window.scrollY > 36);
      if (progressBarRef.current) {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  // Tactile pop bounce on cart counter whenever items are added
  useGSAP(
    () => {
      if (cartCount === 0 || !cartBadgeRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(
        cartBadgeRef.current,
        { scale: 1.45 },
        { scale: 1, duration: 0.48, ease: 'elastic.out(1.1, 0.45)', clearProps: 'transform' }
      );
    },
    { dependencies: [cartCount] }
  );

  // Staggered ScrollTrigger wave reveal for Featured Stretched Canvases grid
  useGSAP(
    () => {
      if (loading || !featuredGridRef.current || featuredCanvases.length === 0) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const cards = featuredGridRef.current.querySelectorAll<HTMLElement>('[data-artwork-card="true"]');
      if (cards.length === 0) return;

      gsap.fromTo(
        cards,
        { y: 30, scale: 0.96, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          stagger: 0.065,
          duration: 0.62,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: featuredGridRef.current,
            start: 'top 88%',
            once: true,
          },
        }
      );
    },
    { scope: featuredGridRef, dependencies: [loading, featuredCanvases.length] }
  );

  // Cosmic Banner scroll reveal & subtle counter-parallax on celestial doodles
  useGSAP(
    () => {
      if (!cosmicBannerRef.current) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const items = cosmicBannerRef.current.querySelectorAll<HTMLElement>('[data-banner-reveal="true"]');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.09,
            duration: 0.68,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: cosmicBannerRef.current,
              start: 'top 85%',
              once: true,
            },
          }
        );
      }

      const saturn = cosmicBannerRef.current.querySelector('[data-cosmic-doodle="left"]');
      const sun = cosmicBannerRef.current.querySelector('[data-cosmic-doodle="right"]');
      if (saturn) {
        gsap.to(saturn, {
          y: -28,
          rotation: 12,
          ease: 'none',
          scrollTrigger: {
            trigger: cosmicBannerRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.9,
          },
        });
      }
      if (sun) {
        gsap.to(sun, {
          y: 24,
          rotation: -18,
          ease: 'none',
          scrollTrigger: {
            trigger: cosmicBannerRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.9,
          },
        });
      }
    },
    { scope: cosmicBannerRef }
  );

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
    setShopModalOpen(false);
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
      {/* SECTION A — Continuous Repeating Top Promo Bar (matches Must Be Nuts layout) */}
      <div className="bg-[#7C3AED] text-[#FFFFFF] h-9 overflow-hidden flex items-center border-b border-[#FFFFFF]/25">
        <div className="animate-marquee-track flex w-max items-center">
          {[0, 1].map((copyIdx) => (
            <div
              key={copyIdx}
              aria-hidden={copyIdx === 1}
              className="flex shrink-0 items-center"
            >
              {TOP_PROMO_REPEATS.map((phrase, idx) => (
                <span
                  key={`${copyIdx}-${idx}`}
                  className="mx-7 sm:mx-10 text-[11px] sm:text-xs font-bold tracking-[0.08em] uppercase whitespace-nowrap"
                >
                  {phrase}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* SECTION B — Integrated Header (Left Links · Center Stacked Brand · Right Icons) */}
      <header
        className={`fixed inset-x-0 z-30 h-16 transition-all duration-200 ${
          headerScrolled
            ? 'top-0 bg-[#0A0A0C]/95 backdrop-blur-sm border-b border-[#FFDA24]/25 shadow-lg'
            : 'top-9 bg-transparent'
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 h-full grid grid-cols-3 items-center gap-4">
          {/* Left Zone: Desktop Nav Links / Mobile Hamburger */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-11 h-11 -ml-2 flex items-center justify-center text-[#FFFFFF] hover:text-[#FFDA24] transition-colors shrink-0"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-6 text-sm font-bold text-[#FFFFFF]"
            >
              <button
                type="button"
                onClick={openShopAll}
                className="nav-link-underline py-1 hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
              >
                Products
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
                href="#room-gallery"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToTarget('#room-gallery');
                }}
                className="nav-link-underline py-1 hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
              >
                Rooms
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
                Our Story
              </a>
            </nav>
          </div>

          {/* Center Zone: Straight Single-Line BagaBay Wordmark */}
          <div className="flex justify-center">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 font-display text-xl sm:text-2xl font-extrabold uppercase tracking-[0.02em] leading-none text-[#FFFFFF] hover:text-[#FFDA24] transition-colors whitespace-nowrap shrink-0"
            >
              <span>BagaBay</span>
              <FourPointStar className="w-3.5 h-3.5 shrink-0" fill="#FFDA24" />
            </a>
          </div>

          {/* Right Zone: Minimal Utility Icons (Search, Account, Bag with Counter Badge) */}
          <div className="flex items-center justify-end gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search artworks"
              className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center text-[#FFFFFF] hover:bg-[#0A0A0C]/30 hover:text-[#FFDA24] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label={`Open account and wishlist (${wishlistIds.length} saved)`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#FFFFFF] hover:bg-[#0A0A0C]/30 hover:text-[#FFDA24] transition-colors"
            >
              <User className="w-[19px] h-[19px]" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#FFDA24] text-[#0A0A0C] text-[10px] font-extrabold flex items-center justify-center leading-none">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#FFFFFF] hover:bg-[#0A0A0C]/30 hover:text-[#FFDA24] transition-colors shrink-0"
            >
              <ShoppingBag className="w-[19px] h-[19px]" />
              <span
                ref={cartBadgeRef}
                className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0A0A0C] text-[#FFDA24] border border-[#FFDA24]/60 text-[10px] font-extrabold tabular-nums flex items-center justify-center leading-none will-change-transform"
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>
        {/* Smooth compositor-only scroll progress bar along sticky header bottom */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[#FFFFFF]/10 transition-opacity duration-200 ${
            headerScrolled ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-gradient-to-r from-[#FFDA24] via-[#EF302B] to-[#7C3AED] will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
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
        {/* SECTION B — Full-Bleed Must-Be-Nuts-Layout Hero with B&W Woodcut Baga Lion & Floating Stretched Canvases */}
        <MascotPosterHero
          products={activeProducts}
          onShopNow={() => scrollToTarget('#featured-artworks')}
          onSelectProduct={(p) => setSelectedProduct(p)}
        />

        {/* SECTION C — Compact Animated Brand Marquee */}
        <BrandMarquee />

        {/* SECTION D — Realistic Room Gallery Right-to-Left Slideshow */}
        <div id="room-gallery" className="scroll-mt-16">
          <TopHeroCarousel
            onExploreArtworks={() => scrollToTarget('#featured-artworks')}
            onShopCollection={openShopAll}
          />
        </div>

        {/* SECTION E — Mid-Page 3-Slide Color-Blocked Editorial Slideshow (Yellow / Red / Purple) */}
        <HeroSlideshow
          onExploreArtworks={() => scrollToTarget('#featured-artworks')}
          onShopCollection={openShopAll}
        />

        {/* SECTION F — Featured Stretched Canvases (8 Primary Designs, 2-Column Mobile, Frameless Drop-Shadow Gallery) */}
        <section
          id="featured-artworks"
          aria-labelledby="featured-heading"
          className="scroll-mt-20 bg-[#1C1C24] text-[#FFFFFF] py-12 sm:py-16 lg:py-20 border-b border-[#FFDA24]/20"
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
                Tap any design to preview stretched canvas room &amp; wall mockups, or pick a size to add straight to cart.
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
              <div
                ref={featuredGridRef}
                className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-7"
              >
                {featuredCanvases.map((product) => (
                  <CanvasProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={toggleWishlist}
                    onOpenProduct={(p) => setSelectedProduct(p)}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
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
          ref={cosmicBannerRef}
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
            data-cosmic-doodle="left"
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute top-6 left-8 will-change-transform"
          >
            <SaturnDoodle
              className="w-20 h-14 animate-cosmic-float"
              planetColor="#EF302B"
              ringColor="#FFDA24"
              stripeColor="#0A0A0C"
            />
          </div>

          <div
            data-cosmic-doodle="right"
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute bottom-6 right-10 will-change-transform"
          >
            <RadiantSunDoodle
              className="w-16 h-16 animate-cosmic-float"
              fill="#FFDA24"
              stroke="#0A0A0C"
            />
          </div>

          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-8 text-center">
            <p
              data-banner-reveal="true"
              className="text-xs font-bold tracking-[0.14em] uppercase text-[#FFDA24] mb-3 will-change-transform"
            >
              A little cosmic · A lot iconic
            </p>

            <div data-banner-reveal="true" className="will-change-transform">
              <MixedHeadline
                as="h2"
                id="cosmic-banner-heading"
                size="banner"
                uprightText="The universe called."
                italicText="Your walls need an upgrade."
                uprightClass="text-[#FFFFFF]"
                italicClass="text-[#FFDA24]"
              />
            </div>

            <p
              data-banner-reveal="true"
              className="mt-4 text-sm sm:text-base text-[#FFFFFF]/90 max-w-xl mx-auto leading-relaxed will-change-transform"
            >
              Original astrological &amp; devotional stretched canvases designed in-house —
              gallery-wrapped on solid pinewood and delivered ready to hang.
            </p>

            <div data-banner-reveal="true" className="mt-6 sm:mt-7 flex justify-center will-change-transform">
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

            {/* Footer Link Groups (Accordion on Mobile, 3 Balanced Columns on Desktop) */}
            {[
              {
                id: 'explore',
                title: 'Explore',
                colClass: 'md:col-span-2',
                content: (
                  <ul className="space-y-2.5 text-sm text-[#FFFFFF]/80">
                    <li>
                      <button
                        type="button"
                        onClick={openShopAll}
                        className="hover:text-[#FFDA24] transition-colors cursor-pointer"
                      >
                        Shop All Artworks
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => scrollToTarget('#featured-artworks')}
                        className="hover:text-[#FFDA24] transition-colors cursor-pointer"
                      >
                        Featured Canvases
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setAccountOpen(true)}
                        className="hover:text-[#FFDA24] transition-colors cursor-pointer"
                      >
                        Track an Order
                      </button>
                    </li>
                    <li>
                      <a
                        href={INFO_PAGES['about-us'].path}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePage('about-us');
                        }}
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        About Us
                      </a>
                    </li>
                    <li>
                      <a
                        href={INFO_PAGES.faq.path}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePage('faq');
                        }}
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        FAQ
                      </a>
                    </li>
                  </ul>
                ),
              },
              {
                id: 'policies',
                title: 'Policies & Legal',
                colClass: 'md:col-span-3',
                content: (
                  <ul className="space-y-2.5 text-sm text-[#FFFFFF]/80">
                    {(
                      [
                        'privacy-policy',
                        'terms-and-conditions',
                        'shipping-policy',
                        'refund-policy',
                      ] as InfoPageSlug[]
                    ).map((pageSlug) => (
                      <li key={pageSlug}>
                        <a
                          href={INFO_PAGES[pageSlug].path}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigatePage(pageSlug);
                          }}
                          className="hover:text-[#FFDA24] transition-colors"
                        >
                          {INFO_PAGES[pageSlug].navLabel}
                        </a>
                      </li>
                    ))}
                  </ul>
                ),
              },
              {
                id: 'connect',
                title: 'Contact & Support',
                colClass: 'md:col-span-3',
                content: (
                  <ul className="space-y-2.5 text-sm text-[#FFFFFF]/80">
                    <li>
                      <a
                        href={INFO_PAGES['contact-us'].path}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePage('contact-us');
                        }}
                        className="hover:text-[#FFDA24] transition-colors"
                      >
                        Contact &amp; Grievance Desk
                      </a>
                    </li>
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
                        href="https://instagram.com/bagabay.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 hover:text-[#FFDA24] transition-colors"
                      >
                        <Instagram className="w-4 h-4 text-[#EF302B]" />
                        <span>@bagabay.in</span>
                      </a>
                    </li>
                    <li className="pt-1 text-xs text-[#FFFFFF]/55 leading-relaxed">
                      Free Pan-India delivery above ₹1,499 · 48-hr dispatch · 7-day replacement
                    </li>
                  </ul>
                ),
              },
            ].map((group) => {
              const isOpen = openFooterGroup === group.id;
              return (
                <div
                  key={group.id}
                  className={`${group.colClass} border-t md:border-t-0 border-[#FFFFFF]/15 pt-4 md:pt-0`}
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

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#FFFFFF]/55">
            <p>© {new Date().getFullYear()} BagaBay. All original artworks reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <a
                href={INFO_PAGES['privacy-policy'].path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('privacy-policy');
                }}
                className="hover:text-[#FFDA24] transition-colors"
              >
                Privacy
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={INFO_PAGES['terms-and-conditions'].path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('terms-and-conditions');
                }}
                className="hover:text-[#FFDA24] transition-colors"
              >
                Terms
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={INFO_PAGES['shipping-policy'].path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('shipping-policy');
                }}
                className="hover:text-[#FFDA24] transition-colors"
              >
                Shipping
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={INFO_PAGES['refund-policy'].path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('refund-policy');
                }}
                className="hover:text-[#FFDA24] transition-colors"
              >
                Refunds
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Interactive Collection Shop Modal */}
      <ShopCatalogModal
        open={shopModalOpen}
        products={activeProducts}
        wishlistIds={wishlistIds}
        onToggleWishlist={toggleWishlist}
        onSelectProduct={(p) => setSelectedProduct(p)}
        onClose={() => setShopModalOpen(false)}
        onAddToCart={handleAddToCart}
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
