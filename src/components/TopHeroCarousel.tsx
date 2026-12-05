import { useEffect, useRef, useState, type TouchEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import heroRoomHorses from '../assets/images/hero_room_horses_1796461034492.jpg';
import heroRoomShiva from '../assets/images/hero_room_shiva_1796461036477.jpg';
import heroRoomKashi from '../assets/images/hero_room_kashi_1796461037494.jpg';

gsap.registerPlugin(ScrollTrigger);

interface BannerSlideSlot {
  id: string;
  slideNumber: string;
  accentHex: string;
  accentBorder: string;
  accentText: string;
  ctaBg: string;
  ctaLabel: string;
  ctaAction: 'featured' | 'shopAll';
  roomTag: string;
  artworkCaption: string;
  imageSrc: string;
  imageAlt: string;
}

const TOP_BANNER_SLIDES: BannerSlideSlot[] = [
  {
    id: 'shopify-hero-1',
    slideNumber: '01',
    accentHex: '#FFDA24',
    accentBorder: 'border-[#FFDA24]/55',
    accentText: 'text-[#FFDA24]',
    ctaBg: 'bg-[#FFDA24] text-[#0A0A0C] hover:bg-[#EF302B] hover:text-[#FFFFFF]',
    ctaLabel: 'Explore Canvases',
    ctaAction: 'featured',
    roomTag: 'Living Room · Gallery Stretched Canvas',
    artworkCaption: 'Seven White Horses Golden Sunset',
    imageSrc: heroRoomHorses,
    imageAlt: 'Seven White Horses Golden Sunset stretched canvas hanging above a cream sofa in a modern living room',
  },
  {
    id: 'shopify-hero-2',
    slideNumber: '02',
    accentHex: '#EF302B',
    accentBorder: 'border-[#EF302B]/65',
    accentText: 'text-[#EF302B]',
    ctaBg: 'bg-[#EF302B] text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]',
    ctaLabel: 'Browse Collections',
    ctaAction: 'shopAll',
    roomTag: 'Sanctuary Lounge · Gallery Stretched Canvas',
    artworkCaption: 'Mahadev Dhyana Edition',
    imageSrc: heroRoomShiva,
    imageAlt: 'Mahadev Dhyana Lord Shiva stretched canvas illuminated on a matte stone wall in a contemporary lounge',
  },
  {
    id: 'shopify-hero-3',
    slideNumber: '03',
    accentHex: '#7C3AED',
    accentBorder: 'border-[#7C3AED]/65',
    accentText: 'text-[#A78BFA]',
    ctaBg: 'bg-[#7C3AED] text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]',
    ctaLabel: 'Shop All 18 Canvases',
    ctaAction: 'shopAll',
    roomTag: 'Dining Lounge · Gallery Stretched Canvas',
    artworkCaption: 'Sacred Kashi Ghats Sunrise',
    imageSrc: heroRoomKashi,
    imageAlt: 'Sacred Kashi Ghats Sunrise stretched canvas hanging above a teak sideboard in a sunlit dining room',
  },
];

interface TopHeroCarouselProps {
  onExploreArtworks: () => void;
  onShopCollection: () => void;
}

/**
 * Full-width Shopify-style horizontal hero slideshow moving right-to-left.
 * Showcases BagaBay gallery-wrapped stretched canvases styled inside realistic interiors
 * with ScrollTrigger reveal, subtle Ken Burns zoom, and kinetic slide captions.
 */
export function TopHeroCarousel({
  onExploreArtworks,
  onShopCollection,
}: TopHeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackWrapRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused || hovered) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % TOP_BANNER_SLIDES.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [paused, hovered]);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!trackWrapRef.current || !sectionRef.current) return;

      gsap.fromTo(
        trackWrapRef.current,
        { y: 28, scale: 0.985, opacity: 0.2 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.78,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 86%',
            once: true,
          },
        }
      );
    },
    { scope: sectionRef }
  );

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!sectionRef.current) return;

      const activeCaption = sectionRef.current.querySelector(
        `[data-room-caption="${activeIndex}"]`
      );
      if (activeCaption) {
        gsap.fromTo(
          activeCaption,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            delay: 0.14,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    },
    { scope: sectionRef, dependencies: [activeIndex] }
  );

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + TOP_BANNER_SLIDES.length) % TOP_BANNER_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % TOP_BANNER_SLIDES.length);
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 44) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  const triggerCta = (action: BannerSlideSlot['ctaAction']) => {
    if (action === 'featured') onExploreArtworks();
    else onShopCollection();
  };

  const currentSlide = TOP_BANNER_SLIDES[activeIndex];

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Primary hero banner slideshow"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative bg-[#0A0A0C] border-b border-[#FFDA24]/20 overflow-hidden"
    >
      {/* Horizontal Right-to-Left Sliding Track (Shopify style) */}
      <div ref={trackWrapRef} className="will-change-transform">
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {TOP_BANNER_SLIDES.map((slide, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <div
                key={slide.id}
                className="w-full shrink-0 h-[56svh] sm:h-[64svh] lg:h-[72vh] max-h-[680px] min-h-[380px] relative bg-[#0A0A0C] flex items-center justify-center p-4 sm:p-8 lg:p-10"
              >
                <div
                  className={`w-full h-full max-w-[1360px] mx-auto rounded-[18px] overflow-hidden border-2 ${slide.accentBorder} bg-[#141418] relative`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-0 right-0 h-1 z-20"
                    style={{ backgroundColor: slide.accentHex }}
                  />
                  <img
                    src={slide.imageSrc}
                    alt={slide.imageAlt}
                    loading="eager"
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-[5200ms] ease-out will-change-transform ${
                      isCurrent ? 'scale-[1.045]' : 'scale-100'
                    }`}
                  />
                  {/* Subtle bottom scrim for room caption legibility */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0A0A0C]/85 via-[#0A0A0C]/35 to-transparent"
                  />
                  <div
                    data-room-caption={idx}
                    className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 right-4 z-10 flex items-end justify-between gap-4 will-change-transform"
                  >
                    <div>
                      <p className="text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase text-[#FFDA24]">
                        {slide.roomTag}
                      </p>
                      <p className="font-display text-lg sm:text-2xl font-bold text-[#FFFFFF] leading-tight mt-0.5">
                        {slide.artworkCaption}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Shopify Controls Strip */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 pb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2" role="tablist" aria-label="Top hero slides">
          {TOP_BANNER_SLIDES.map((s, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Hero slide ${s.slideNumber}`}
                onClick={() => setActiveIndex(idx)}
                className="h-9 flex items-center px-0.5"
              >
                <span
                  className="block h-2 rounded-full transition-all duration-300"
                  style={{
                    width: isCurrent ? 36 : 10,
                    backgroundColor: isCurrent ? s.accentHex : 'rgba(255,255,255,0.28)',
                  }}
                />
              </button>
            );
          })}
          <span className="ml-2 text-xs font-semibold tabular-nums text-[#FFFFFF]/70">
            {currentSlide.slideNumber} / 0{TOP_BANNER_SLIDES.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerCta(currentSlide.ctaAction)}
            className={`min-h-[40px] px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${currentSlide.ctaBg}`}
          >
            <span>{currentSlide.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label={paused ? 'Play top slideshow' : 'Pause top slideshow'}
            className="w-10 h-10 rounded-full border border-[#FFFFFF]/25 bg-[#141418] text-[#FFFFFF] hover:border-[#FFDA24] hover:text-[#FFDA24] flex items-center justify-center transition-colors"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous hero banner"
            className="w-10 h-10 rounded-full border border-[#FFFFFF]/25 bg-[#141418] text-[#FFFFFF] hover:border-[#FFDA24] hover:text-[#FFDA24] flex items-center justify-center transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next hero banner"
            className="w-10 h-10 rounded-full border border-[#FFFFFF]/25 bg-[#141418] text-[#FFFFFF] hover:border-[#FFDA24] hover:text-[#FFDA24] flex items-center justify-center transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
