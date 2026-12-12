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
import { FourPointStar } from './CelestialDoodles';
import { CanvasProductCard } from './CanvasProductCard';
import { ProductPageView } from './ProductPageView';
import { CatalogPage } from './CatalogPage';
import { GalleryHero } from './GalleryHero';
import { IntroHero, introEnabled } from './IntroHero';
import { CategoryShowcase } from './CategoryShowcase';
import { ProductRail } from './ProductRail';
import { BestsellerCylinder } from './BestsellerCylinder';
import { ReviewsMarquee } from './ReviewsMarquee';
import { CanvasStory } from './CanvasStory';
import { useHomeMotion } from './motion/useHomeMotion';
import { CartCheckoutDrawer } from './CartCheckoutDrawer';
import { AccountDrawer, SearchOverlay } from './AccountSearchOverlays';
import { ShopCatalogModal } from './ShopCatalogModal';
import { INFO_PAGES, type InfoPageSlug } from '../data/legalPages';

gsap.registerPlugin(ScrollTrigger);

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  page: 'home' | 'shop' | 'product' | 'notFound';
  productSlug?: string;
  onNavigateProduct: (product: Product) => void;
  onNavigateShop: (collection?: string) => void;
  shopKey?: string;
  onNavigateHome: () => void;
  onNavigatePage: (slug: InfoPageSlug) => void;
}

const WISHLIST_STORAGE_KEY = 'bagabay_wishlist_ids_v1';
const CART_STORAGE_KEY = 'bagabay_cart_v1';

const RAILS: { key: string; title: string; all: string; match: (p: Product) => boolean }[] = [
  { key: 'bestsellers', title: 'Best sellers', all: 'All best sellers', match: (p) => p.isBestSeller },
  { key: 'gods', title: 'Gods', all: 'All gods', match: (p) => p.category === 'God Artworks' },
  { key: 'divine', title: 'Divine art', all: 'All divine art', match: (p) => p.category === 'Religious Artworks' },
  { key: 'zodiac', title: 'Zodiac', all: 'All zodiac', match: (p) => p.category === 'Astrological Artworks' },
];

const TOP_PROMO_REPEATS = [
  'GET 15% OFF ON ORDERS ABOVE ₹2500',
  'DELIVERY INCLUDED ON EVERY ORDER',
  'GET 15% OFF ON ORDERS ABOVE ₹2500',
  'READY-TO-HANG STRETCHED CANVASES',
  'GET 15% OFF ON ORDERS ABOVE ₹2500',
];

function StorefrontInner({ products, loading, page, shopKey, productSlug, onNavigateProduct, onNavigateShop, onNavigateHome, onNavigatePage }: StorefrontViewProps) {
  const { scrollToTarget } = useSmoothScroll();
  useHomeMotion(page === 'home');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(CART_STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter((item) => item && typeof item.productId === 'string'
        && /^[a-z0-9_-]{3,80}$/i.test(item.productId) && products.some(p => p.id === item.productId && Object.hasOwn(p.variants, item.size))
        && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 20).slice(0, 50) : [];
    } catch { return []; }
  });
  useEffect(() => { try { window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch { /* Storage may be disabled. */ } }, [cart]);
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

  const openProduct = (product: Product) => { setSearchOpen(false); setAccountOpen(false); setShopModalOpen(false); onNavigateProduct(product); };
  const selectedProduct = products.find(p => p.slug === productSlug && p.status === 'active');
  const goToSection = (target: string) => { if (page !== 'home') { onNavigateHome(); requestAnimationFrame(() => document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' })); } else scrollToTarget(target); };
  const [cartOpen, setCartOpen] = useState(false);
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [openFooterGroup, setOpenFooterGroup] = useState<string | null>(null);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [heroSolid, setHeroSolid] = useState(false); // header turns white once the intro hero has scrolled away
  const introHome = page === 'home' && introEnabled();

  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const cartBadgeRef = useRef<HTMLSpanElement | null>(null);
  const featuredGridRef = useRef<HTMLDivElement | null>(null);
  const cosmicBannerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setHeaderScrolled(window.scrollY > 36);
      const hero = document.querySelector('.intro-hero') as HTMLElement | null;
      setHeroSolid(hero ? window.scrollY > hero.offsetTop + hero.offsetHeight - 110 : false);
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

  const handleBuyNow = (productId: string, size: PrintSizeKey, quantity: number) => {
    setBuyNowItem({ productId, size, quantity });
    setShopModalOpen(false);
    setCartOpen(true);
  };

  const handleAddToCart = (productId: string, size: PrintSizeKey, quantity: number) => {
    setBuyNowItem(null);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId && i.size === size);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
        return updated;
      }
      return [...prev, { productId, size, quantity }];
    });
    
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
    onNavigateShop();
  };

  return (
    <div id="top" className={`storefront-shell premium-theme min-h-screen bg-[#231F1C] text-[#F7F2E9] ${page !== 'home' ? 'inner-page' : ''} ${introHome ? 'intro-home' : ''} ${heroSolid ? 'hero-solid' : ''}`}>
      {/* SECTION A — Continuous Repeating Top Promo Bar (matches Must Be Nuts layout) */}
      <div className="promo-bar h-9 flex items-center justify-center">
        <span className="text-[10px] sm:text-xs font-semibold tracking-[0.14em] uppercase whitespace-nowrap">Free shipping across India</span>
      </div>

      {/* SECTION B — Integrated Header (Left Links · Center Stacked Brand · Right Icons) */}
      <header
        className={`fixed inset-x-0 z-30 h-16 transition-all duration-200 ${
          headerScrolled
            ? 'top-0 bg-[#231F1C]/95 backdrop-blur-sm border-b border-[#D8BE91]/25 shadow-lg'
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
              className="lg:hidden w-11 h-11 -ml-2 flex items-center justify-center text-[#F7F2E9] hover:text-[#D8BE91] transition-colors shrink-0"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-6 text-sm font-bold text-[#F7F2E9]"
            >
              <button
                type="button"
                onClick={openShopAll}
                className="nav-link-underline py-1 hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0"
              >
                Products
              </button>
              <a
                href="#featured-artworks"
                onClick={(e) => {
                  e.preventDefault();
                  goToSection('#featured-artworks');
                }}
                className="nav-link-underline py-1 hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0"
              >
                Featured
              </a>
              <a
                href="#room-gallery"
                onClick={(e) => {
                  e.preventDefault();
                  goToSection('#room-gallery');
                }}
                className="nav-link-underline py-1 hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0"
              >
                Rooms
              </a>
              <a
                href="#mid-showcase"
                onClick={(e) => {
                  e.preventDefault();
                  goToSection('#mid-showcase');
                }}
                className="nav-link-underline py-1 hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0"
              >
                Showcase
              </a>
              <a
                href="#about"
                onClick={(e) => {
                  e.preventDefault();
                  goToSection('#about');
                }}
                className="nav-link-underline py-1 hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0"
              >
                Our Story
              </a>
            </nav>
          </div>

          {/* Center Zone: Straight Single-Line BagaBay Wordmark */}
          <div className="flex justify-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-2.5 font-display text-xl sm:text-2xl font-extrabold uppercase tracking-[0.02em] leading-none text-[#F7F2E9] hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="pr-0.5">BagaBay</span>
              <FourPointStar className="w-3 h-3 shrink-0" fill="#D8BE91" />
            </a>
          </div>

          {/* Right Zone: Minimal Utility Icons (Search, Account, Bag with Counter Badge) */}
          <div className="flex items-center justify-end gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search artworks"
              className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center text-[#F7F2E9] hover:bg-[#231F1C]/30 hover:text-[#D8BE91] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label={`Open account and wishlist (${wishlistIds.length} saved)`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#F7F2E9] hover:bg-[#231F1C]/30 hover:text-[#D8BE91] transition-colors"
            >
              <User className="w-[19px] h-[19px]" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#D8BE91] text-[#231F1C] text-[10px] font-extrabold flex items-center justify-center leading-none">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => { setBuyNowItem(null); setCartOpen(true); }}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#F7F2E9] hover:bg-[#231F1C]/30 hover:text-[#D8BE91] transition-colors shrink-0"
            >
              <ShoppingBag className="w-[19px] h-[19px]" />
              <span
                ref={cartBadgeRef}
                className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#231F1C] text-[#D8BE91] border border-[#D8BE91]/60 text-[10px] font-extrabold tabular-nums flex items-center justify-center leading-none will-change-transform"
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>
        {/* Smooth compositor-only scroll progress bar along sticky header bottom */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[#F7F2E9]/10 transition-opacity duration-200 ${
            headerScrolled ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-gradient-to-r from-[#D8BE91] via-[#71342F] to-[#35483E] will-change-transform"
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
          className="lg:hidden fixed inset-x-0 top-[100px] bottom-0 z-40 bg-[#231F1C] text-[#F7F2E9] border-t-2 border-[#D8BE91] p-6 flex flex-col justify-between overflow-y-auto"
        >
          <nav className="space-y-3">
            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                openShopAll();
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#D8BE91] text-[#231F1C] border-2 border-[#231F1C] shadow-sm flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>Shop All Artworks</span>
              <ArrowRight className="w-5 h-5 text-[#231F1C]" />
            </button>

            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                goToSection('#featured-artworks');
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#302925] text-[#F7F2E9] border-2 border-[#35483E] shadow-sm flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>Featured Canvases</span>
              <ArrowRight className="w-5 h-5 text-[#D8BE91]" />
            </button>

            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                goToSection('#mid-showcase');
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#302925] text-[#F7F2E9] border-2 border-[#71342F] shadow-sm flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>Showcase</span>
              <ArrowRight className="w-5 h-5 text-[#71342F]" />
            </button>

            <button
              type="button"
              data-mobile-nav-item="true"
              onClick={() => {
                setMobileMenuOpen(false);
                goToSection('#about');
              }}
              className="w-full py-3.5 px-4 rounded-[14px] bg-[#302925] text-[#F7F2E9] border-2 border-[#D8BE91]/45 flex items-center justify-between font-display font-bold text-2xl text-left"
            >
              <span>About BagaBay</span>
              <ArrowRight className="w-5 h-5 text-[#D8BE91]" />
            </button>

            <div data-mobile-nav-item="true" className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="min-h-[48px] px-4 rounded-[12px] bg-[#35483E] text-[#F7F2E9] font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4 text-[#D8BE91]" />
                <span>Search</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAccountOpen(true);
                }}
                className="min-h-[48px] px-4 rounded-[12px] bg-[#71342F] text-[#F7F2E9] font-semibold text-sm flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4 text-[#D8BE91]" />
                <span>Account</span>
              </button>
            </div>
          </nav>

          <p className="text-xs font-semibold text-[#D8BE91]/80 pt-6">
            
          </p>
        </div>
      )}

      <main>
        {page === 'product' && selectedProduct ? <ProductPageView key={selectedProduct.id} product={selectedProduct} products={products} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onSelectProduct={openProduct} onShop={onNavigateShop} onAddToCart={handleAddToCart} onBuyNow={handleBuyNow}/> : page === 'shop' ? <CatalogPage key={shopKey} products={products} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onSelectProduct={openProduct} onAddToCart={handleAddToCart}/> : page === 'notFound' || page === 'product' ? <section className="not-found premium-content"><p className="eyebrow">BagaBay</p><h1>Something moved.<br/><em>Beautiful art is still here.</em></h1><p>This page or artwork is no longer available.</p><a className="premium-button" href="/shop" onClick={e => { e.preventDefault(); onNavigateShop(); }}>Explore all canvases <ArrowRight size={16}/></a></section> : <>
        {/* SECTION B — Full-Bleed Must-Be-Nuts-Layout Hero with B&W Woodcut Baga Lion & Floating Stretched Canvases */}
        {introEnabled()
          ? <IntroHero products={activeProducts} onShopNow={onNavigateShop} onSelectProduct={openProduct} />
          : <GalleryHero products={activeProducts} onShopNow={onNavigateShop} onSelectProduct={openProduct} />}

        <div id="featured-artworks">
          {RAILS.slice(0, 2).map((rail) => {
            return rail.key === 'bestsellers'
              ? <BestsellerCylinder key={rail.key} id={`rail-${rail.key}`} title={rail.title} allLabel={rail.all} products={activeProducts.filter(rail.match)} onOpenProduct={openProduct} onViewAll={() => onNavigateShop(rail.key)} />
              : <ProductRail key={rail.key} id={`rail-${rail.key}`} title={rail.title} allLabel={rail.all} products={activeProducts.filter(rail.match)} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onOpenProduct={openProduct} onAddToCart={handleAddToCart} onViewAll={() => onNavigateShop(rail.key)} />;
          })}
        </div>

        <CanvasStory products={activeProducts} onShop={onNavigateShop} />

        <div>
          {RAILS.slice(2).map((rail) => (
            <ProductRail key={rail.key} id={`rail-${rail.key}`} title={rail.title} allLabel={rail.all} products={activeProducts.filter(rail.match)} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onOpenProduct={openProduct} onAddToCart={handleAddToCart} onViewAll={() => onNavigateShop(rail.key)} />
          ))}
        </div>

        <CategoryShowcase products={activeProducts} onShop={onNavigateShop} />

        <ReviewsMarquee />

        <section id="about" aria-labelledby="cosmic-banner-heading" className="brand-statement"><h2 id="cosmic-banner-heading">Art that makes <em>a house a home.</em></h2><a href="/shop" className="premium-button" onClick={e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); openShopAll(); } }}>Shop all <ArrowRight size={16} /></a></section>
        </>}
      </main>

      {/* SECTION H — Compact Black Footer (Collapsible on Mobile) */}
      <footer className="site-footer bg-[#231F1C] text-[#F7F2E9] py-10 sm:py-14">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#F7F2E9]/15">
            {/* Brand Column */}
            <div className="md:col-span-4 space-y-2.5">
              <div className="inline-flex items-center gap-2 font-display text-2xl font-extrabold text-[#F7F2E9]">
                <span>BagaBay</span>
                <FourPointStar className="w-4 h-4 text-[#D8BE91]" fill="#D8BE91" />
              </div>
            </div>

            {/* Footer Link Groups (Accordion on Mobile, 3 Balanced Columns on Desktop) */}
            {[
              {
                id: 'explore',
                title: 'Explore',
                colClass: 'md:col-span-2',
                content: (
                  <ul className="space-y-2.5 text-sm text-[#F7F2E9]/80">
                    <li>
                      <button
                        type="button"
                        onClick={openShopAll}
                        className="hover:text-[#D8BE91] transition-colors cursor-pointer"
                      >
                        Shop All Artworks
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => goToSection('#featured-artworks')}
                        className="hover:text-[#D8BE91] transition-colors cursor-pointer"
                      >
                        Featured Canvases
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => setAccountOpen(true)}
                        className="hover:text-[#D8BE91] transition-colors cursor-pointer"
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
                        className="hover:text-[#D8BE91] transition-colors"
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
                        className="hover:text-[#D8BE91] transition-colors"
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
                  <ul className="space-y-2.5 text-sm text-[#F7F2E9]/80">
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
                          className="hover:text-[#D8BE91] transition-colors"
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
                  <ul className="space-y-2.5 text-sm text-[#F7F2E9]/80">
                    <li>
                      <a
                        href={INFO_PAGES['contact-us'].path}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePage('contact-us');
                        }}
                        className="hover:text-[#D8BE91] transition-colors"
                      >
                        Contact &amp; Grievance Desk
                      </a>
                    </li>
                    <li>
                      <a
                        href="mailto:hello@bagabay.in"
                        className="hover:text-[#D8BE91] transition-colors"
                      >
                        hello@bagabay.in
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://instagram.com/bagabay.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 hover:text-[#D8BE91] transition-colors"
                      >
                        <Instagram className="w-4 h-4 text-[#71342F]" />
                        <span>@bagabay.in</span>
                      </a>
                    </li>
                    <li className="pt-1 text-xs text-[#F7F2E9]/55 leading-relaxed">
                      Delivery included across India · 48-hr dispatch · 7-day replacement
                    </li>
                  </ul>
                ),
              },
            ].map((group) => {
              const isOpen = openFooterGroup === group.id;
              return (
                <div
                  key={group.id}
                  className={`${group.colClass} border-t md:border-t-0 border-[#F7F2E9]/15 pt-4 md:pt-0`}
                >
                  {/* Mobile Collapsible Trigger */}
                  <button
                    type="button"
                    onClick={() => setOpenFooterGroup(isOpen ? null : group.id)}
                    aria-expanded={isOpen}
                    className="md:hidden w-full flex items-center justify-between py-1 text-left font-display font-bold text-base text-[#F7F2E9]"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#D8BE91] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Desktop Heading */}
                  <h3 className="hidden md:block font-display font-bold text-sm tracking-wide uppercase text-[#D8BE91] mb-3">
                    {group.title}
                  </h3>

                  <div className={`${isOpen ? 'block mt-3' : 'hidden'} md:block`}>
                    {group.content}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7F2E9]/55">
            <p>© {new Date().getFullYear()} BagaBay. All original artworks reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <a
                href={INFO_PAGES['privacy-policy'].path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage('privacy-policy');
                }}
                className="hover:text-[#D8BE91] transition-colors"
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
                className="hover:text-[#D8BE91] transition-colors"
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
                className="hover:text-[#D8BE91] transition-colors"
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
                className="hover:text-[#D8BE91] transition-colors"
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
        onSelectProduct={openProduct}
        onClose={() => setShopModalOpen(false)}
        onAddToCart={handleAddToCart}
      />



      {/* Shopping Bag & Checkout Drawer */}
      <CartCheckoutDrawer
        open={cartOpen}
        cart={buyNowItem ? [buyNowItem] : cart}
        products={products}
        startAtCheckout={buyNowItem !== null}
        onClose={() => { setCartOpen(false); setBuyNowItem(null); }}
        onUpdateQty={(id, size, delta) => buyNowItem ? setBuyNowItem(prev => prev && prev.productId === id && prev.size === size ? { ...prev, quantity: Math.max(1, prev.quantity + delta) } : prev) : handleUpdateQty(id, size, delta)}
        onChangeSize={(id, oldSize, newSize) => buyNowItem ? setBuyNowItem(prev => prev && prev.productId === id && prev.size === oldSize ? { ...prev, size: newSize } : prev) : handleChangeSize(id, oldSize, newSize)}
        onRemoveItem={(id, size) => buyNowItem ? setBuyNowItem(prev => prev && prev.productId === id && prev.size === size ? null : prev) : handleRemoveItem(id, size)}
        onOrderPlaced={() => { if (buyNowItem) setBuyNowItem(null); else setCart([]); }}
      />

      {/* Search Overlay */}
      <SearchOverlay
        open={searchOpen}
        products={activeProducts}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={openProduct}
        onQuickAdd={(productId, size) => size && handleAddToCart(productId, size, 1)}
      />

      {/* Account, Wishlist & Live Order Lookup Drawer */}
      <AccountDrawer
        open={accountOpen}
        products={activeProducts}
        wishlistIds={wishlistIds}
        onClose={() => setAccountOpen(false)}
        onToggleWishlist={toggleWishlist}
        onSelectProduct={openProduct}
        onQuickAdd={(productId, size) => size && handleAddToCart(productId, size, 1)}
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

