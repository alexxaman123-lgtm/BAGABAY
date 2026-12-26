import { Fragment, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { useSite } from '../data/siteClient';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  ChevronDown,
  Instagram,
  Search,
  User,
} from 'lucide-react';
import type { CartItem, PrintSizeKey, Product } from '../types/commerce';
import { SmoothScrollProvider, useSmoothScroll } from './motion/SmoothScrollProvider';
import { MixedHeadline } from './motion/MixedHeadline';
import { MagneticButton } from './motion/MagneticButton';
import { ProductPageView } from './ProductPageView';
import { CatalogPage } from './CatalogPage';
import { GalleryHero } from './GalleryHero';
import { IntroHero, introEnabled } from './IntroHero';
import { BestsellerCylinder } from './BestsellerCylinder';
import { GalleryWall } from '../gallery/GalleryWall';
import { displayName, findBySlug } from '../catalog/editorial';
import { collectionPath, publishedCollections } from '../data/collections';
import { JOURNAL } from '../data/journal';
import type { ShopActions } from './ContentPages';
import { ParallaxRoom } from './ParallaxRoom';
import { VillaFilm } from './VillaFilm';
import { loadEngine, type StageHandle } from '../gallery/ProductStage';
import { takeOrigin, trackArtworkClicks, type CanvasOrigin } from '../gallery/origin';
import { SiteHeader } from './SiteHeader';
import { ReviewsMarquee } from './ReviewsMarquee';
import { useHomeMotion } from './motion/useHomeMotion';
import { CartCheckoutDrawer } from './CartCheckoutDrawer';
import { holdStill } from '../utils/scrollPosition';
import { useHeldPage } from '../utils/heldPage';
import { AccountDrawer, SearchOverlay } from './AccountSearchOverlays';
import { ShopCatalogModal } from './ShopCatalogModal';
import { INFO_PAGES, type InfoPageSlug } from '../data/legalPages';

gsap.registerPlugin(ScrollTrigger);

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  page: 'home' | 'shop' | 'product' | 'content' | 'notFound';
  /** Collection, journal and policy pages, drawn inside the same header, cart and footer. */
  content?: (shop: ShopActions) => ReactNode;
  /** Moves to an address inside the site. */
  onNavigatePath: (path: string) => void;
  productSlug?: string;
  onNavigateProduct: (product: Product) => void;
  onNavigateShop: (collection?: string) => void;
  shopKey?: string;
  /** The home page, from the top or from one of its sections. */
  onNavigateHome: (section?: string) => void;
  onCloseProduct: () => void;
  onNavigatePage: (slug: InfoPageSlug) => void;
}

const WISHLIST_STORAGE_KEY = 'bagabay_wishlist_ids_v1';
const CART_STORAGE_KEY = 'bagabay_cart_v1';

const RAILS: { key: string; title: string; all: string; match: (p: Product) => boolean }[] = [
  { key: 'bestsellers', title: 'Best sellers', all: 'All best sellers', match: (p) => p.isBestSeller },
  { key: 'gods', title: 'Gods', all: 'All gods', match: (p) => p.category === 'God Artworks' },
  { key: 'divine', title: 'Divine art', all: 'All divine art', match: (p) => p.category === 'Religious Artworks' },
  { key: 'zodiac', title: 'Zodiac', all: 'All zodiac', match: (p) => p.category === 'Astrological Artworks' },
  { key: 'nature', title: 'Nature', all: 'All nature', match: (p) => p.category === 'Nature Artworks' },
  { key: 'modern', title: 'Modern art', all: 'All modern art', match: (p) => p.category === 'Modern Artworks' },
];

const HEADER_LINKS = [{ label: 'Shop all', path: '/shop' }, ...RAILS.slice(1).map(rail => ({ label: rail.title, path: `/shop?c=${rail.key}` })), { label: 'Journal', path: JOURNAL.path }];

/** Admin's order first, then everything else as the catalogue has it. */
const ordered = (products: Product[], order: string[]) => {
  if (!order.length) return products;
  const rank = new Map(order.map((id, i) => [id, i]));
  return products.map((p, i) => ({ p, i })).sort((a, b) => (rank.get(a.p.id) ?? order.length + a.i) - (rank.get(b.p.id) ?? order.length + b.i)).map(x => x.p);
};

function StorefrontInner({ products, loading, page, shopKey, productSlug, onNavigateProduct, onNavigateShop, onNavigateHome, onCloseProduct, onNavigatePage, onNavigatePath, content }: StorefrontViewProps) {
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

  // Which canvas each product was opened from, so closing can return it to the same place on the wall.
  const origins = useRef(new Map<string, CanvasOrigin>());
  const arrival = useRef({ slug: '', time: -Infinity });
  const openProduct = (product: Product) => {
    const origin = takeOrigin();
    // The page under the chosen canvas stops gliding at once, so the canvas leaves from a wall that is not moving.
    holdStill();
    if (origin) { origins.current.set(product.slug, origin); arrival.current = { slug: product.slug, time: performance.now() }; } else origins.current.delete(product.slug);
    setSearchOrigin(null); setAccountOpen(false); setShopModalOpen(false); onNavigateProduct(product);
  };
  const arriving = (slug: string, over: boolean) => arrival.current.slug === slug && performance.now() - arrival.current.time < 1500 ? (over ? 'open' as const : 'swap' as const) : undefined;
  useEffect(() => {
    // Fetch the 3D code and the clicked artwork's texture on hover, focus or touch, ahead of the click.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return trackArtworkClicks(() => {});
    // Phones give no hover to go on, so the code is also fetched, and the graphics card prepared, once the page has gone quiet.
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const idle = window.setTimeout(() => { if (!saving && !document.documentElement.hasAttribute('data-film')) void loadEngine().then(engine => engine.warm()).catch(() => {}); }, 5000);
    const untrack = trackArtworkClicks(src => { void loadEngine().then(engine => /\/canvas-3q\//.test(src) ? undefined : engine.loadArtwork(new URL(src, location.href).pathname)).catch(() => {}); });
    return () => { window.clearTimeout(idle); untrack(); };
  }, []);
  const selectedProduct = findBySlug(products.filter(p => p.status === 'active'), productSlug);
  // A product opened over a page outlives its route by one animation: the canvas goes back to its place first.
  const over = page !== 'product' ? selectedProduct : undefined;
  useHeldPage(Boolean(over));
  const stage = useRef<StageHandle>(null);
  const [held, setHeld] = useState<{ product: Product; turn: number; closing: boolean; origin: CanvasOrigin | null; arrive?: 'open' | 'swap' } | null>(null);
  if (over && (!held || held.closing || held.product.id !== over.id)) setHeld({ product: over, turn: (held?.turn ?? 0) + 1, closing: false, origin: origins.current.get(over.slug) ?? null, arrive: arriving(over.slug, !held || held.closing) });
  else if (!over && held && !held.closing) setHeld({ ...held, closing: true });
  const closingTurn = held?.closing ? held.turn : 0;
  useEffect(() => {
    if (!closingTurn) return;
    let current = true;
    void (stage.current?.leave() ?? Promise.resolve()).then(() => {
      if (!current) return;
      setHeld(null);
      if (held?.origin?.keyboard) held.origin.element.closest<HTMLElement>('a, button')?.focus({ preventScroll: true });
    });
    return () => { current = false; };
  }, [closingTurn]);
  const goToSection = (target: string) => { if (page !== 'home' || over) onNavigateHome(target); else scrollToTarget(target); };
  useEffect(() => {
    // Links to a part of this page glide there; every other link changes page.
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!link || event.defaultPrevented || !document.querySelector(link.hash)) return;
      event.preventDefault();
      scrollToTarget(link.hash);
    };
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
  }, [scrollToTarget]);
  const [cartOpen, setCartOpen] = useState(false);
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const [searchOrigin, setSearchOrigin] = useState<DOMRect | null>(null);
  const openSearch = (event: ReactMouseEvent<HTMLButtonElement>) => {
    setSearchOrigin(event.currentTarget.getBoundingClientRect());
    setMobileMenuOpen(false);
  };
  const [accountOpen, setAccountOpen] = useState(false);
  const [startTracking, setStartTracking] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  useEffect(() => {
    const openTracking = () => {
      if (window.location.hash !== '#track-order') return;
      setMobileMenuOpen(false);
      setStartTracking(true);
      setAccountOpen(true);
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    };
    openTracking();
    window.addEventListener('hashchange', openTracking);
    return () => window.removeEventListener('hashchange', openTracking);
  }, []);
  const [openFooterGroup, setOpenFooterGroup] = useState<string | null>(null);
  const [intro] = useState(introEnabled); // decided once per visit: the address changes while a product is open over the page
  const introHome = page === 'home' && intro;

  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const cartBadgeRef = useRef<HTMLSpanElement | null>(null);
  const featuredGridRef = useRef<HTMLDivElement | null>(null);
  const cosmicBannerRef = useRef<HTMLElement | null>(null);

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

  const closable = Boolean(over) && !cartOpen && !searchOrigin && !accountOpen && !mobileMenuOpen;
  useEffect(() => {
    if (!closable) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseProduct(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closable, onCloseProduct]);

  const site = useSite();
  const activeProducts = ordered(products.filter((p) => p.status === 'active'), site.productOrder);
  const railTitle = (key: string, fallback: string) => site.home.rails[key] || fallback;
  const headerLinks = site.navigation.length ? site.navigation : HEADER_LINKS;
  const promo = site.announcement.active && site.announcement.messages.length ? site.announcement.messages : [];
  const instagramHandle = '@' + site.contact.instagram.replace(/\/$/, '').split('/').pop();
  const hungElsewhere = new Set(activeProducts.filter((p) => p.isBestSeller).slice(0, 6).map((p) => p.id));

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
    <div id="top" className={`storefront-shell premium-theme min-h-screen bg-[#231F1C] text-[#F7F2E9] ${page !== 'home' ? 'inner-page' : ''} ${introHome ? 'intro-home' : ''}`}>
      {/* SECTION A — Continuous Repeating Top Promo Bar (matches Must Be Nuts layout) */}
      {promo.length > 0 && <div className="promo-bar" aria-label="Store offers">
        <div className="promo-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="promo-copy" aria-hidden={copy === 1 || undefined}>
              {(promo.length < 4 ? [...promo, ...promo, ...promo].slice(0, Math.max(4, promo.length)) : promo).map((message, i) => (
                <span key={i} className="promo-item">{message}<i aria-hidden="true">·</i></span>
              ))}
            </span>
          ))}
        </div>
      </div>}

      <SiteHeader links={headerLinks} onNavigatePath={onNavigatePath} onHome={() => { setMobileMenuOpen(false); onNavigateHome(); }}
        menuOpen={mobileMenuOpen} onMenu={() => setMobileMenuOpen(v => !v)} onSearch={openSearch} onAccount={() => { setMobileMenuOpen(false); setStartTracking(false); setAccountOpen(true); }}
        onCart={() => { setMobileMenuOpen(false); setBuyNowItem(null); setCartOpen(true); }} savedCount={wishlistIds.length} cartCount={cartCount} badge={cartBadgeRef} />

      {/* Bluorng-style menu panel: bold links + outlined category chips, every width */}
      {mobileMenuOpen && (
        <div
          ref={mobileMenuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="bb-menu-panel"
        >
          <nav className="bb-menu-links" aria-label="Primary navigation">
            <button type="button" data-mobile-nav-item="true" onClick={() => { setMobileMenuOpen(false); openShopAll(); }}>
              <span>Shop All Artworks</span><ArrowRight className="w-5 h-5" />
            </button>
            <button type="button" data-mobile-nav-item="true" onClick={() => { setMobileMenuOpen(false); goToSection('#bestsellers'); }}>
              <span>Bestsellers</span><ArrowRight className="w-5 h-5" />
            </button>
            <button type="button" data-mobile-nav-item="true" onClick={() => { setMobileMenuOpen(false); onNavigatePath(JOURNAL.path); }}>
              <span>Journal</span><ArrowRight className="w-5 h-5" />
            </button>
            <button type="button" data-mobile-nav-item="true" onClick={() => { setMobileMenuOpen(false); goToSection('#collections'); }}>
              <span>Collections</span><ArrowRight className="w-5 h-5" />
            </button>
            <button type="button" data-mobile-nav-item="true" onClick={() => { setMobileMenuOpen(false); onNavigatePage('about-us'); }}>
              <span>About BAGABAY</span><ArrowRight className="w-5 h-5" />
            </button>
          </nav>
          <div className="bb-menu-chips" data-mobile-nav-item="true">
            <p>Shop by collection</p>
            <div>
              {RAILS.map((rail) => (
                <button key={rail.key} type="button" onClick={() => { setMobileMenuOpen(false); onNavigateShop(rail.key); }}>
                  {rail.title}
                </button>
              ))}
              <button type="button" onClick={openSearch}>
                <Search className="w-4 h-4" /> Search
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); setStartTracking(false); setAccountOpen(true); }}>
                <User className="w-4 h-4" /> Account
              </button>
            </div>
          </div>
        </div>
      )}

      <main inert={Boolean(over)}>
        {page === 'product' && selectedProduct ? <ProductPageView key={selectedProduct.id} origin={origins.current.get(selectedProduct.slug) ?? null} arrive={arriving(selectedProduct.slug, false)} product={selectedProduct} products={products} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onSelectProduct={openProduct} onShop={onNavigateShop} onAddToCart={handleAddToCart} onBuyNow={handleBuyNow}/> : page === 'content' && content ? content({ products: activeProducts, wishlistIds, toggleWishlist, openProduct }) : page === 'shop' ? <CatalogPage key={shopKey} products={products} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onSelectProduct={openProduct}/> : page === 'notFound' || page === 'product' ? <section className="not-found"><h1>This wall is empty</h1><p>The page you were looking for has moved or is no longer here.</p><a href="/shop">See all canvases</a></section> : <>
        {/* SECTION B — Full-Bleed Must-Be-Nuts-Layout Hero with B&W Woodcut Baga Lion & Floating Stretched Canvases */}
        {intro
          ? <IntroHero products={activeProducts} onShopNow={onNavigateShop} onSelectProduct={openProduct} />
          : <GalleryHero products={activeProducts} onShopNow={onNavigateShop} onSelectProduct={openProduct} />}

        <div id="bestsellers">
          <BestsellerCylinder id="rail-bestsellers" title={site.home.bestsellersTitle} allLabel="All best sellers" products={activeProducts.filter((p) => p.isBestSeller).map((p) => ({ ...p, title: displayName(p) }))} onOpenProduct={openProduct} onViewAll={() => onNavigateShop('bestsellers')} paused={Boolean(held)} />
        </div>

        {site.home.showRails && <div id="collections">
          {RAILS.slice(1).map((rail) => (
            <Fragment key={rail.key}>
              {rail.key === 'zodiac' && <VillaFilm products={activeProducts} onOpen={openProduct} paused={Boolean(held)} />}
              <GalleryWall id={rail.key} title={railTitle(rail.key, rail.title)} products={activeProducts.filter(rail.match)} featuredElsewhere={hungElsewhere} onOpen={openProduct} onViewAll={() => onNavigateShop(rail.key)} />
            </Fragment>
          ))}
        </div>}

        {site.home.showRoom && <ParallaxRoom products={activeProducts} onOpen={openProduct} onExplore={onNavigateShop} />}

        {site.home.showReviews && <ReviewsMarquee />}
        </>}
      </main>

      {held && <ProductPageView key={held.turn} product={over ?? held.product} products={products} wishlistIds={wishlistIds} onToggleWishlist={toggleWishlist} onSelectProduct={openProduct} onShop={onNavigateShop} onAddToCart={handleAddToCart} onBuyNow={handleBuyNow} onClose={onCloseProduct} stage={stage} origin={held.origin} arrive={held.arrive} />}

      {/* SECTION H — Compact Black Footer (Collapsible on Mobile) */}
      <footer inert={Boolean(over)} className="site-footer bg-[#231F1C] text-[#F7F2E9] py-10 sm:py-14">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#F7F2E9]/15">
            {/* Brand Column */}
            <div className="md:col-span-2 space-y-2.5">
              <div className="inline-flex items-center gap-2 font-display text-2xl font-extrabold text-[#F7F2E9]">
                <span>BAGABAY</span>
              </div>
            </div>

            {/* Footer Link Groups (Accordion on Mobile, 3 Balanced Columns on Desktop) */}
            {[
              {
                id: 'collections',
                title: 'Collections',
                colClass: 'md:col-span-2',
                content: (
                  <ul className="space-y-2.5 text-sm text-[#F7F2E9]/80">
                    {publishedCollections(activeProducts).map((c) => <li key={c.slug}><a href={collectionPath(c.slug)}>{c.name}</a></li>)}
                  </ul>
                ),
              },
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
                        onClick={() => goToSection('#bestsellers')}
                        className="hover:text-[#D8BE91] transition-colors cursor-pointer"
                      >
                        Bestsellers
                      </button>
                    </li>
                    <li><a href={JOURNAL.path}>Journal</a></li>
                    <li>
                      <button
                        type="button"
                        onClick={() => { setStartTracking(true); setAccountOpen(true); }}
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
                        href={'mailto:' + site.contact.email}
                        className="hover:text-[#D8BE91] transition-colors"
                      >
                        {site.contact.email}
                      </a>
                    </li>
                    <li>
                      <a
                        href={site.contact.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 hover:text-[#D8BE91] transition-colors"
                      >
                        <Instagram className="w-4 h-4 text-[#71342F]" />
                        <span>{instagramHandle}</span>
                      </a>
                    </li>
                    <li className="pt-1 text-xs text-[#F7F2E9]/55 leading-relaxed">
                      {site.footer.note || 'Delivery included across India · 48-hr dispatch · 7-day replacement'}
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

          <div className="footer-giant" aria-hidden="true">BAGABAY</div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7F2E9]/55">
            <p>© {new Date().getFullYear()} BAGABAY. All original artworks reserved.</p>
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
        origin={searchOrigin}
        products={activeProducts}
        onClose={() => setSearchOrigin(null)}
        onSelectProduct={openProduct}
        onQuickAdd={(productId, size) => size && handleAddToCart(productId, size, 1)}
      />

      {/* Account, Wishlist & Live Order Lookup Drawer */}
      <AccountDrawer
        startTracking={startTracking}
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

