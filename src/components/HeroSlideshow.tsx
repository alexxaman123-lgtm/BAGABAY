import { useEffect, useRef, useState, type TouchEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { MixedHeadline } from './motion/MixedHeadline';
import { MagneticButton } from './motion/MagneticButton';
import { CircularText } from './motion/CircularText';
import { CrescentMoonDoodle, FourPointStar, SaturnDoodle } from './CelestialDoodles';
import midRoomGanesha from '../assets/images/mid_room_ganesha_1796461038637.jpg';
import midRoomKrishna from '../assets/images/mid_room_krishna_1796461038986.jpg';
import midRoomBuddha from '../assets/images/mid_room_buddha_1796461042009.jpg';

export interface HeroSlideConfig {
  id: string;
  slideNumber: string;
  bgClass: string;
  eyebrow: string;
  eyebrowClass: string;
  uprightHeadline: string;
  italicHeadline: string;
  uprightClass: string;
  italicClass: string;
  subcopy: string;
  subcopyClass: string;
  ctaLabel: string;
  ctaClass: string;
  ctaAction: 'featured' | 'shopAll';
  imageSrc: string;
  imageAlt: string;
  controlTone: 'dark' | 'light';
}

// Strictly Yellow (#FFDA24), Red (#EF302B), and Purple (#7C3AED)
const HERO_SLIDES: HeroSlideConfig[] = [
  {
    id: 'slide-yellow',
    slideNumber: '01',
    bgClass: 'bg-[#FFDA24]',
    eyebrow: 'BagaBay · Gallery-Wrapped Stretched Canvases',
    eyebrowClass: 'text-[#0A0A0C]/80',
    uprightHeadline: 'Good vibes.',
    italicHeadline: 'Great walls.',
    uprightClass: 'text-[#0A0A0C]',
    italicClass: 'text-[#EF302B]',
    subcopy: 'Hand-stretched pinewood-frame canvases designed in-house and shipped ready to hang.',
    subcopyClass: 'text-[#0A0A0C]/85',
    ctaLabel: 'Explore Canvases',
    ctaClass:
      'bg-[#0A0A0C] text-[#FFFFFF] hover:bg-[#EF302B] hover:text-[#FFFFFF] border-[#0A0A0C]',
    ctaAction: 'featured',
    imageSrc: midRoomGanesha,
    imageAlt: 'Shri Siddhivinayak Floral stretched canvas hanging above a teak console in a modern foyer',
    controlTone: 'dark',
  },
  {
    id: 'slide-red',
    slideNumber: '02',
    bgClass: 'bg-[#EF302B]',
    eyebrow: 'Auspicious Art · Zero Boring Decor',
    eyebrowClass: 'text-[#FFFFFF]/90',
    uprightHeadline: 'Sacred vibes.',
    italicHeadline: 'Bold walls.',
    uprightClass: 'text-[#FFFFFF]',
    italicClass: 'text-[#FFDA24]',
    subcopy: 'Devotional & Vastu stretched canvases crafted for rich color and instant wall presence.',
    subcopyClass: 'text-[#FFFFFF]/90',
    ctaLabel: 'Browse Collections',
    ctaClass:
      'bg-[#FFDA24] text-[#0A0A0C] hover:bg-[#0A0A0C] hover:text-[#FFDA24] border-[#0A0A0C]',
    ctaAction: 'shopAll',
    imageSrc: midRoomKrishna,
    imageAlt: 'Shri Krishna Makhan and Lotus stretched canvas hanging above a mustard velvet chair in a reading corner',
    controlTone: 'light',
  },
  {
    id: 'slide-purple',
    slideNumber: '03',
    bgClass: 'bg-[#7C3AED]',
    eyebrow: 'A Little Cosmic · A Lot Iconic',
    eyebrowClass: 'text-[#FFFFFF]/90',
    uprightHeadline: 'Your art.',
    italicHeadline: 'Your space.',
    uprightClass: 'text-[#FFFFFF]',
    italicClass: 'text-[#FFDA24]',
    subcopy: 'Museum-depth 380 GSM stretched canvases made for living rooms, foyers, and calm sanctuaries.',
    subcopyClass: 'text-[#FFFFFF]/90',
    ctaLabel: 'Shop the Collection',
    ctaClass:
      'bg-[#FFDA24] text-[#0A0A0C] hover:bg-[#0A0A0C] hover:text-[#FFDA24] border-[#0A0A0C]',
    ctaAction: 'shopAll',
    imageSrc: midRoomBuddha,
    imageAlt: 'Serene Marble Buddha Mandala stretched canvas hanging in a calm sunlit yoga sanctuary',
    controlTone: 'light',
  },
];

interface HeroSlideshowProps {
  onExploreArtworks: () => void;
  onShopCollection: () => void;
}

/**
 * Editorial 3-slide Yellow / Red / Purple slideshow positioned in the middle of the webpage.
 * Slides transition right-to-left with GSAP showcasing real stretched canvases inside lifestyle rooms.
 */
export function HeroSlideshow({
  onExploreArtworks,
  onShopCollection,
}: HeroSlideshowProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const doodlesRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const slide = HERO_SLIDES[activeSlide];

  useEffect(() => {
    if (paused || hovered) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);

    return () => window.clearInterval(timer);
  }, [paused, hovered]);

  // Right-to-left GSAP slide transition for visual frame + staggered copy entrance
  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (frameRef.current) {
        gsap.fromTo(
          frameRef.current,
          { xPercent: 26, scale: 0.96, opacity: 0 },
          {
            xPercent: 0,
            scale: 1,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          }
        );
      }

      if (sectionRef.current) {
        const copyNodes = sectionRef.current.querySelectorAll('[data-slide-copy="true"]');
        if (copyNodes.length > 0) {
          gsap.fromTo(
            copyNodes,
            { y: 16, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.07,
              duration: 0.56,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            }
          );
        }
      }
    },
    { scope: sectionRef, dependencies: [activeSlide] }
  );

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!doodlesRef.current) return;

      const floaters = doodlesRef.current.querySelectorAll('[data-float="true"]');
      floaters.forEach((node, idx) => {
        gsap.to(node, {
          y: idx % 2 === 0 ? -12 : 10,
          rotation: idx % 2 === 0 ? 10 : -8,
          duration: 2.6 + idx * 0.55,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      });
    },
    { scope: doodlesRef }
  );

  const goPrev = () => {
    setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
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

  const handleCta = () => {
    if (slide.ctaAction === 'featured') onExploreArtworks();
    else onShopCollection();
  };

  const isLightText = slide.controlTone === 'light';

  return (
    <section
      ref={sectionRef}
      id="mid-showcase"
      aria-roledescription="carousel"
      aria-label="Mid-page BagaBay featured slideshow"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative overflow-hidden border-y-2 border-[#0A0A0C] transition-colors duration-700 ease-out ${slide.bgClass}`}
    >
      {/* Floating Celestial Doodles (strictly Yellow, Red, Purple, Black) */}
      <div
        ref={doodlesRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div data-float="true" className="hidden sm:block absolute top-8 left-[45%] opacity-90">
          <FourPointStar
            className="w-7 h-7"
            fill={activeSlide === 0 ? '#EF302B' : '#FFDA24'}
          />
        </div>
        <div data-float="true" className="hidden lg:block absolute top-6 left-8 opacity-90">
          <SaturnDoodle
            className="w-20 h-14"
            planetColor={activeSlide === 1 ? '#FFDA24' : '#EF302B'}
            ringColor="#0A0A0C"
            stripeColor={activeSlide === 1 ? '#7C3AED' : '#FFDA24'}
          />
        </div>
        <div data-float="true" className="hidden lg:block absolute top-10 right-10 opacity-90">
          <CrescentMoonDoodle
            className="w-12 h-12"
            fill={activeSlide === 0 ? '#7C3AED' : '#FFDA24'}
            stroke="#0A0A0C"
          />
        </div>
      </div>

      <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14 lg:py-16 flex flex-col justify-between gap-6 lg:gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
          {/* Copy Column */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <p
              data-slide-copy="true"
              className={`text-xs sm:text-[13px] font-medium tracking-[0.12em] mb-2 sm:mb-3 will-change-transform ${slide.eyebrowClass}`}
            >
              {slide.eyebrow}
            </p>

            <MixedHeadline
              as="h2"
              size="hero"
              trigger="mount"
              animKey={slide.id}
              uprightText={slide.uprightHeadline}
              italicText={slide.italicHeadline}
              uprightClass={slide.uprightClass}
              italicClass={slide.italicClass}
            />

            <p
              data-slide-copy="true"
              className={`mt-2.5 sm:mt-4 text-sm sm:text-base lg:text-lg max-w-md leading-snug will-change-transform ${slide.subcopyClass}`}
            >
              {slide.subcopy}
            </p>

            <div data-slide-copy="true" className="mt-4 sm:mt-6 flex items-center gap-3 will-change-transform">
              <MagneticButton
                type="button"
                onClick={handleCta}
                className={`min-h-[46px] sm:min-h-[52px] px-6 sm:px-7 border-2 font-semibold text-sm sm:text-[15px] inline-flex items-center gap-2.5 shadow-[4px_4px_0_#0A0A0C] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0A0A0C] transition-all whitespace-nowrap ${slide.ctaClass}`}
              >
                <span>{slide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </MagneticButton>
            </div>
          </div>

          {/* Photorealistic Room Visual Column (sliding right-to-left) */}
          <div className="lg:col-span-6 order-1 lg:order-2 relative overflow-hidden p-1">
            <div
              ref={frameRef}
              className="relative aspect-[4/3] max-h-[300px] sm:max-h-[400px] lg:max-h-[450px] w-full overflow-hidden rounded-[18px] border-2 border-[#0A0A0C] bg-[#0A0A0C] shadow-[6px_6px_0_#0A0A0C]"
            >
              <img
                src={slide.imageSrc}
                alt={slide.imageAlt}
                loading="eager"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {activeSlide === 2 && (
              <div className="hidden sm:block absolute bottom-2 left-2 z-20">
                <CircularText
                  text="GOOD VIBES ✦ GREAT WALLS ✦ ORIGINAL ART ✦ "
                  size={96}
                  spinDuration={18}
                  textColor="#0A0A0C"
                  centerFill="#FFDA24"
                />
              </div>
            )}

            {activeSlide === 1 && (
              <div
                aria-hidden="true"
                className="hidden sm:flex absolute top-3 right-3 z-20 w-14 h-14 rounded-full bg-[#FFDA24] border-2 border-[#0A0A0C] items-center justify-center shadow-[3px_3px_0_#0A0A0C]"
              >
                <FourPointStar className="w-6 h-6 animate-slow-spin" fill="#0A0A0C" />
              </div>
            )}
          </div>
        </div>

        {/* Slideshow Controls Bar */}
        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2" role="tablist" aria-label="Mid-page slides">
            {HERO_SLIDES.map((s, idx) => {
              const isCurrent = idx === activeSlide;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Mid slide ${idx + 1}: ${s.uprightHeadline} ${s.italicHeadline}`}
                  onClick={() => setActiveSlide(idx)}
                  className="h-9 flex items-center px-0.5"
                >
                  <span
                    className={`block h-2.5 rounded-full border border-[#0A0A0C] transition-all duration-300 ${
                      isCurrent
                        ? isLightText
                          ? 'w-10 bg-[#FFDA24]'
                          : 'w-10 bg-[#0A0A0C]'
                        : isLightText
                          ? 'w-2.5 bg-[#FFFFFF]/40 hover:bg-[#FFFFFF]'
                          : 'w-2.5 bg-[#0A0A0C]/30 hover:bg-[#0A0A0C]'
                    }`}
                  />
                </button>
              );
            })}
            <span
              className={`ml-2 text-xs font-semibold tabular-nums ${
                isLightText ? 'text-[#FFFFFF]/85' : 'text-[#0A0A0C]/80'
              }`}
            >
              0{activeSlide + 1} / 0{HERO_SLIDES.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? 'Play showcase slideshow' : 'Pause showcase slideshow'}
              className={`w-10 h-10 rounded-full border-2 border-[#0A0A0C] flex items-center justify-center transition-colors ${
                isLightText
                  ? 'bg-[#0A0A0C]/30 text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]'
                  : 'bg-[#0A0A0C] text-[#FFDA24] hover:bg-[#EF302B] hover:text-[#FFFFFF]'
              }`}
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous showcase slide"
              className={`w-10 h-10 rounded-full border-2 border-[#0A0A0C] flex items-center justify-center transition-colors ${
                isLightText
                  ? 'bg-[#0A0A0C] text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]'
                  : 'bg-[#0A0A0C] text-[#FFFFFF] hover:bg-[#EF302B]'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next showcase slide"
              className={`w-10 h-10 rounded-full border-2 border-[#0A0A0C] flex items-center justify-center transition-colors ${
                isLightText
                  ? 'bg-[#0A0A0C] text-[#FFFFFF] hover:bg-[#FFDA24] hover:text-[#0A0A0C]'
                  : 'bg-[#0A0A0C] text-[#FFFFFF] hover:bg-[#EF302B]'
              }`}
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
