import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowRight } from 'lucide-react';
import type { Product } from '../types/commerce';
import { MagneticButton } from './motion/MagneticButton';
import { FourPointStar } from './CelestialDoodles';
import { BagaMascotAnimated } from './BagaMascotAnimated';

gsap.registerPlugin(ScrollTrigger);

interface MascotPosterHeroProps {
  products: Product[];
  onShopNow: () => void;
  onSelectProduct: (product: Product) => void;
}

interface FloatingCanvasSpec {
  id: string;
  productSlug: string;
  fallbackSrc: string;
  alt: string;
  positionClass: string;
  sizeClass: string;
  rotateDeg: number;
  floatY: number;
  duration: number;
  parallaxDepth: number;
}

const FLOATING_CANVASES: FloatingCanvasSpec[] = [
  // Left field (aspect ratios matched to each artwork so zero white studio margins show)
  {
    id: 'float-left-top',
    productSlug: 'shri-siddhivinayak-floral-canvas',
    fallbackSrc: '/assets/aistudio/ganesh_ji_e78fd731.webp',
    alt: 'Shri Siddhivinayak Floral stretched canvas',
    positionClass: 'top-[13%] left-[3%] sm:left-[4%] lg:left-[5%]',
    sizeClass: 'w-14 h-[74px] sm:w-[74px] sm:h-[98px] lg:w-[86px] lg:h-[114px]',
    rotateDeg: -13,
    floatY: -10,
    duration: 3.5,
    parallaxDepth: 1.25,
  },
  {
    id: 'float-left-upper',
    productSlug: 'surya-dev-madhubani-chariot-canvas',
    fallbackSrc: '/assets/aistudio/suryadevmadhu_a7e92a5e.webp',
    alt: 'Surya Dev Madhubani stretched canvas',
    positionClass: 'hidden md:block top-[27%] left-[15%] lg:left-[17%]',
    sizeClass: 'w-[58px] h-[76px] lg:w-[68px] lg:h-[90px]',
    rotateDeg: 11,
    floatY: 9,
    duration: 4.1,
    parallaxDepth: 0.75,
  },
  {
    id: 'float-left-mid',
    productSlug: 'seven-white-horses-golden-sunset-canvas',
    fallbackSrc: '/assets/aistudio/HORSE_EVE_MOCK_4d8ee12d.webp',
    alt: 'Seven White Horses Golden Sunset stretched canvas',
    positionClass: 'hidden sm:block top-[48%] left-[2%] lg:left-[3%]',
    sizeClass: 'w-24 h-16 lg:w-32 lg:h-[82px]',
    rotateDeg: -8,
    floatY: -11,
    duration: 4.4,
    parallaxDepth: 1.1,
  },
  {
    id: 'float-left-low',
    productSlug: 'madhubani-twin-peacocks-lotus-canvas',
    fallbackSrc: '/assets/aistudio/peamadhu1_ef27d6e4.webp',
    alt: 'Madhubani Twin Peacocks stretched canvas',
    positionClass: 'hidden lg:block bottom-[16%] left-[3.5%]',
    sizeClass: 'w-24 h-16',
    rotateDeg: 14,
    floatY: 8,
    duration: 3.9,
    parallaxDepth: 0.9,
  },

  // Right field
  {
    id: 'float-right-top',
    productSlug: 'mahadev-dhyana-stretched-canvas',
    fallbackSrc: '/assets/aistudio/shiv_ji_2_738bda76.webp',
    alt: 'Mahadev Dhyana stretched canvas',
    positionClass: 'top-[13%] right-[3%] sm:right-[5%] lg:right-[6%]',
    sizeClass: 'w-14 h-[74px] sm:w-[74px] sm:h-[98px] lg:w-[86px] lg:h-[114px]',
    rotateDeg: 12,
    floatY: -10,
    duration: 3.8,
    parallaxDepth: 1.2,
  },
  {
    id: 'float-right-upper',
    productSlug: 'shri-krishna-makhan-lotus-canvas',
    fallbackSrc: '/assets/aistudio/krishna_ji_5583ea1f.webp',
    alt: 'Shri Krishna Makhan and Lotus stretched canvas',
    positionClass: 'hidden md:block top-[31%] right-[14%] lg:right-[16.5%]',
    sizeClass: 'w-[58px] h-[78px] lg:w-[68px] lg:h-[92px]',
    rotateDeg: -10,
    floatY: 9,
    duration: 4.3,
    parallaxDepth: 0.72,
  },
  {
    id: 'float-right-mid',
    productSlug: 'sacred-kashi-ghats-sunrise-canvas',
    fallbackSrc: '/assets/aistudio/kashi_06e92db8.webp',
    alt: 'Sacred Kashi Ghats Sunrise stretched canvas',
    positionClass: 'hidden sm:block top-[49%] right-[2.5%] lg:right-[3.5%]',
    sizeClass: 'w-24 h-16 lg:w-32 lg:h-[82px]',
    rotateDeg: 9,
    floatY: -9,
    duration: 4.0,
    parallaxDepth: 1.05,
  },
  {
    id: 'float-right-foreground',
    productSlug: 'serene-marble-buddha-mandala-canvas',
    fallbackSrc: '/assets/aistudio/Free_Canvas_Mockup_1-Recovered_79dae295.webp',
    alt: 'Serene Marble Buddha Mandala stretched canvas',
    positionClass: 'bottom-[9%] right-[4%] sm:right-[10%] lg:right-[18%]',
    sizeClass: 'w-[66px] h-[86px] sm:w-[86px] sm:h-[114px] lg:w-[100px] lg:h-[132px]',
    rotateDeg: -7,
    floatY: 12,
    duration: 3.5,
    parallaxDepth: 1.35,
  },
];

/**
 * Full-bleed campaign hero with kinetic GSAP typography choreography,
 * interactive jolly animated Baga Lion mascot, and depth-layered parallax floating canvases.
 */
export function MascotPosterHero({
  products,
  onShopNow,
  onSelectProduct,
}: MascotPosterHeroProps) {
  const heroRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!heroRef.current) return;

      const line1 = heroRef.current.querySelector('[data-hero-line="1"]');
      const line2 = heroRef.current.querySelector('[data-hero-line="2"]');
      const stamp = heroRef.current.querySelector('[data-hero-stamp="true"]');
      const cta = heroRef.current.querySelector('[data-hero-cta="true"]');
      const stars = heroRef.current.querySelectorAll('[data-hero-star="true"]');
      const orbitItems = heroRef.current.querySelectorAll<HTMLElement>('[data-orbit-canvas="true"]');

      // 1. Staggered kinetic headline & stamp-slam entrance
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      if (line1) {
        tl.fromTo(
          line1,
          { yPercent: 105, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.68, clearProps: 'transform,opacity' },
          0.06
        );
      }
      if (line2) {
        tl.fromTo(
          line2,
          { yPercent: 105, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.65, clearProps: 'transform,opacity' },
          0.16
        );
      }
      if (stamp) {
        tl.fromTo(
          stamp,
          { scale: 1.24, rotation: -6, opacity: 0 },
          {
            scale: 1,
            rotation: -1,
            opacity: 1,
            duration: 0.62,
            ease: 'back.out(2.1)',
            clearProps: 'opacity',
          },
          0.26
        );
      }
      if (cta) {
        tl.fromTo(
          cta,
          { y: 18, scale: 0.92, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.56,
            ease: 'back.out(1.7)',
            clearProps: 'transform,opacity',
          },
          0.38
        );
      }

      // 2. Orbiting stretched canvases pop in with elastic bounce + continuous gentle float + scroll drift
      orbitItems.forEach((el, idx) => {
        const yAmp = Number(el.dataset.floatY || 10);
        const dur = Number(el.dataset.duration || 4);
        const depth = Number(el.dataset.depth || 1);

        gsap.fromTo(
          el,
          { scale: 0.72, opacity: 0, y: 20 },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.68,
            delay: 0.14 + idx * 0.055,
            ease: 'back.out(1.65)',
            onComplete: () => {
              gsap.to(el, {
                y: yAmp,
                rotation: idx % 2 === 0 ? 2.4 : -2.4,
                duration: dur,
                ease: 'sine.inOut',
                repeat: -1,
                yoyo: true,
              });
            },
          }
        );

        // Scroll-linked vertical drift on parent wrapper
        const driftTarget = el.parentElement;
        if (driftTarget && heroRef.current) {
          gsap.to(driftTarget, {
            y: -36 * depth,
            ease: 'none',
            scrollTrigger: {
              trigger: heroRef.current,
              start: 'top top',
              end: 'bottom top',
              scrub: 0.85,
            },
          });
        }
      });

      // 3. Twinkling floating spark stars
      stars.forEach((star, idx) => {
        gsap.to(star, {
          rotation: idx % 2 === 0 ? 180 : -180,
          scale: 1.22,
          duration: 3.4 + idx * 0.8,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      });
    },
    { scope: heroRef }
  );

  // Subtle depth-based mouse parallax across the floating canvases on desktop
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }

    const layers = Array.from(hero.querySelectorAll<HTMLElement>('[data-parallax-layer="true"]'));
    const quickHandlers = layers.map((layer) => ({
      depth: Number(layer.dataset.depth || 1),
      xTo: gsap.quickTo(layer, 'x', { duration: 0.75, ease: 'power3.out' }),
      yTo: gsap.quickTo(layer, 'y', { duration: 0.75, ease: 'power3.out' }),
    }));

    const onMove = (e: MouseEvent) => {
      const rect = hero.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      quickHandlers.forEach(({ depth, xTo, yTo }) => {
        xTo(nx * 24 * depth);
        yTo(ny * 16 * depth);
      });
    };

    const onLeave = () => {
      quickHandlers.forEach(({ xTo, yTo }) => {
        xTo(0);
        yTo(0);
      });
    };

    hero.addEventListener('mousemove', onMove, { passive: true });
    hero.addEventListener('mouseleave', onLeave);
    return () => {
      hero.removeEventListener('mousemove', onMove);
      hero.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  const handleOpenCanvas = (slug: string) => {
    const found = products.find((p) => p.slug === slug) ?? products[0];
    if (found) onSelectProduct(found);
  };

  return (
    <section
      ref={heroRef}
      aria-label="BagaBay campaign hero"
      className="relative w-full min-h-[78svh] sm:min-h-[84svh] lg:min-h-[calc(100vh-36px)] max-h-[860px] bg-[#EF302B] text-[#FFFFFF] overflow-hidden border-b-4 border-[#0A0A0C] flex flex-col justify-between pt-20 sm:pt-24 lg:pt-28"
    >
      {/* Subtle radial depth vignette for poster punch (strictly Red-to-Black depth) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 52% 42%, rgba(255, 218, 36, 0.09) 0%, rgba(239, 48, 43, 0) 55%, rgba(10, 10, 12, 0.22) 100%)',
        }}
      />

      {/* Playful Depth-Parallax Floating Stretched Canvases around Left & Right Periphery */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {FLOATING_CANVASES.map((item) => {
          const matchedProduct = products.find((p) => p.slug === item.productSlug);
          const src = matchedProduct?.imageUrl || item.fallbackSrc;
          const label = matchedProduct?.title || item.alt;

          return (
            <div key={item.id} className={`absolute ${item.positionClass} will-change-transform`}>
              <div
                data-parallax-layer="true"
                data-depth={item.parallaxDepth}
                className="will-change-transform"
              >
                <div
                  data-orbit-canvas="true"
                  data-float-y={item.floatY}
                  data-duration={item.duration}
                  data-depth={item.parallaxDepth}
                  className="will-change-transform"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenCanvas(item.productSlug)}
                    aria-label={`View ${label}`}
                    style={{ transform: `rotate(${item.rotateDeg}deg)` }}
                    className={`pointer-events-auto group block ${item.sizeClass} rounded-[6px] overflow-hidden bg-[#0A0A0C] border-2 border-[#0A0A0C] shadow-[0_14px_28px_rgba(10,10,12,0.42)] hover:scale-110 hover:border-[#FFDA24] hover:shadow-[0_18px_32px_rgba(10,10,12,0.55)] hover:z-30 transition-all duration-300 focus-visible:outline-2 focus-visible:outline-[#FFDA24]`}
                  >
                    <img
                      src={src}
                      alt={item.alt}
                      loading="eager"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover scale-[1.32] group-hover:scale-[1.4] transition-transform duration-300"
                    />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {/* Animated Yellow & Purple 4-Point Spark Stars */}
        <div
          data-hero-star="true"
          className="hidden sm:block absolute top-[21%] left-[25%] opacity-95 will-change-transform"
        >
          <FourPointStar className="w-5 h-5" fill="#FFDA24" />
        </div>
        <div
          data-hero-star="true"
          className="hidden sm:block absolute top-[20%] right-[24%] opacity-95 will-change-transform"
        >
          <FourPointStar className="w-6 h-6" fill="#FFDA24" />
        </div>
        <div
          data-hero-star="true"
          className="hidden lg:block absolute bottom-[26%] right-[10%] opacity-90 will-change-transform"
        >
          <FourPointStar className="w-5 h-5" fill="#7C3AED" />
        </div>
      </div>

      {/* Center-Upper Kinetic Stacked Headline + Angled Solid Black Stamp Block */}
      <div className="relative z-20 max-w-[1100px] mx-auto px-4 sm:px-8 text-center pt-3 sm:pt-5 lg:pt-6">
        <h1 className="font-display font-extrabold tracking-[-0.035em] leading-[1.02] text-[clamp(2.85rem,7.2vw,6.25rem)] text-[#FFFFFF] select-none">
          <span className="block overflow-hidden py-1">
            <span
              data-hero-line="1"
              className="block drop-shadow-[0_4px_12px_rgba(10,10,12,0.18)] will-change-transform"
            >
              Sacred art
            </span>
          </span>
          <span className="mt-0.5 sm:mt-1 inline-flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 lg:ml-28">
            <span className="inline-block overflow-hidden py-1">
              <span
                data-hero-line="2"
                className="inline-block drop-shadow-[0_4px_12px_rgba(10,10,12,0.18)] will-change-transform"
              >
                Bold
              </span>
            </span>
            <span
              data-hero-stamp="true"
              className="inline-block bg-[#0A0A0C] text-[#FFFFFF] px-4 sm:px-6 lg:px-7 py-1 sm:py-1.5 -rotate-1 shadow-[6px_6px_0_#FFDA24] will-change-transform"
              style={{ clipPath: 'polygon(0 4%, 100% 0%, 99% 96%, 1% 100%)' }}
            >
              Walls
            </span>
          </span>
        </h1>

        <div data-hero-cta="true" className="mt-5 sm:mt-7 lg:ml-56 flex justify-center will-change-transform">
          <MagneticButton
            type="button"
            onClick={onShopNow}
            className="min-h-[48px] sm:min-h-[52px] px-7 sm:px-8 rounded-full bg-[#FFDA24] hover:bg-[#0A0A0C] text-[#0A0A0C] hover:text-[#FFDA24] border-2 border-[#0A0A0C] font-bold text-sm sm:text-[15px] inline-flex items-center gap-2.5 shadow-[4px_4px_0_#0A0A0C] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0A0A0C] transition-colors whitespace-nowrap"
          >
            <span>Shop Stretched Canvases</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </MagneticButton>
        </div>
      </div>

      {/* Bottom-Left Anchored Interactive Jolly Animated Baga Lion Mascot */}
      <div className="relative z-20 w-full max-w-[1360px] mx-auto px-4 sm:px-8 flex justify-start items-end pointer-events-none mt-2 sm:-mt-12 lg:-mt-40">
        <div className="lg:ml-[9%] translate-y-2">
          <BagaMascotAnimated heroContainerRef={heroRef} />
        </div>
      </div>
    </section>
  );
}
