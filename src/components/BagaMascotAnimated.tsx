import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { FourPointStar } from './CelestialDoodles';

gsap.registerPlugin(ScrollTrigger);

const CHEER_PHRASES = ['Good vibes!', 'Great walls!', 'Roar!', 'So iconic!'];

interface BagaMascotAnimatedProps {
  /** Ref to the parent hero section so pointer tracking covers the whole hero cleanly */
  heroContainerRef: React.RefObject<HTMLElement | null>;
}

/**
 * Interactive, agency-crafted animated Baga Lion mascot:
 * - Bespoke hand-drawn black-and-white dry-brush/linocut character (laughing idle + waving celebration)
 * - Squash-and-stretch spring entrance, joyful chuckle breathing loop, animated comic joy-sparks
 * - Cursor-reactive playful tilt on desktop + click/tap high-five wave burst with comic starbursts
 * - Scroll-linked parallax drift via ScrollTrigger (compositor-only transforms, reduced-motion safe)
 */
export function BagaMascotAnimated({ heroContainerRef }: BagaMascotAnimatedProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const parallaxWrapRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const burstRef = useRef<HTMLDivElement | null>(null);
  const speechRef = useRef<HTMLDivElement | null>(null);
  const waveTimeoutRef = useRef<number | null>(null);

  const [isWaving, setIsWaving] = useState(false);
  const [cheerIndex, setCheerIndex] = useState(0);

  // Preload waving celebration frame so click swap is instantaneous
  useEffect(() => {
    const preload = new Image();
    preload.src = '/assets/baga_lion_jolly_wave.png';
  }, []);

  useEffect(() => {
    return () => {
      if (waveTimeoutRef.current !== null) {
        window.clearTimeout(waveTimeoutRef.current);
      }
    };
  }, []);

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || !stageRef.current || !bodyRef.current) return;

      const body = bodyRef.current;
      const shadow = shadowRef.current;
      const idleSparks = stageRef.current.querySelectorAll<HTMLElement>('[data-idle-spark="true"]');

      // 1. Playful elastic hop-in entrance with squash & stretch
      const introTl = gsap.timeline({ defaults: { transformOrigin: '50% 96%' } });
      introTl
        .fromTo(
          body,
          { y: 68, scaleY: 0.84, scaleX: 1.09, rotation: -6, opacity: 0 },
          {
            y: -10,
            scaleY: 1.05,
            scaleX: 0.97,
            rotation: 2.2,
            opacity: 1,
            duration: 0.62,
            ease: 'power3.out',
          }
        )
        .to(body, {
          y: 0,
          scaleY: 1,
          scaleX: 1,
          rotation: 0,
          duration: 0.58,
          ease: 'elastic.out(1, 0.52)',
        });

      // 2. Continuous living joyful chuckle / breathing bounce loop
      const idleTl = gsap.timeline({
        repeat: -1,
        delay: 1.2,
        defaults: { transformOrigin: '50% 96%' },
      });
      idleTl
        .to(body, {
          y: -6,
          scaleY: 1.028,
          scaleX: 0.985,
          rotation: 1.6,
          duration: 1.45,
          ease: 'sine.inOut',
        })
        .to(body, {
          y: 1,
          scaleY: 0.985,
          scaleX: 1.015,
          rotation: -1.1,
          duration: 1.35,
          ease: 'sine.inOut',
        })
        .to(body, {
          y: -4,
          scaleY: 1.02,
          scaleX: 0.99,
          rotation: 0.9,
          duration: 1.15,
          ease: 'sine.inOut',
        })
        .to(body, {
          y: 0,
          scaleY: 1,
          scaleX: 1,
          rotation: 0,
          duration: 1.1,
          ease: 'sine.inOut',
        });

      // Ground contact shadow responds subtly to chuckle bounce
      if (shadow) {
        gsap.to(shadow, {
          scaleX: 0.92,
          opacity: 0.24,
          duration: 1.45,
          delay: 1.2,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      }

      // 3. Hand-drawn laugh/joy sparks near muzzle twinkle rhythmically
      idleSparks.forEach((spark, idx) => {
        gsap.fromTo(
          spark,
          { scale: 0.72, opacity: 0.45, rotation: idx % 2 === 0 ? -12 : 12 },
          {
            scale: 1.14,
            opacity: 1,
            rotation: idx % 2 === 0 ? 10 : -10,
            duration: 1.2 + idx * 0.3,
            delay: 0.5 + idx * 0.22,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          }
        );
      });

      // 4. Scroll-linked playful parallax lift as user scrolls past the hero
      if (heroContainerRef.current && parallaxWrapRef.current) {
        gsap.to(parallaxWrapRef.current, {
          y: -26,
          rotation: -2.5,
          ease: 'none',
          scrollTrigger: {
            trigger: heroContainerRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.75,
          },
        });
      }
    },
    { scope: stageRef }
  );

  // Desktop cursor-reactive joyful lean toward the pointer
  useEffect(() => {
    const hero = heroContainerRef.current;
    const wrap = parallaxWrapRef.current;
    if (!hero || !wrap) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }

    const xTo = gsap.quickTo(wrap, 'x', { duration: 0.6, ease: 'power3.out' });
    const rotTo = gsap.quickTo(wrap, 'rotation', { duration: 0.7, ease: 'power3.out' });

    const onMove = (e: MouseEvent) => {
      const rect = hero.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5; // -0.5..0.5
      xTo(nx * 14);
      rotTo(nx * 4.2);
    };

    const onLeave = () => {
      xTo(0);
      rotTo(0);
    };

    hero.addEventListener('mousemove', onMove, { passive: true });
    hero.addEventListener('mouseleave', onLeave);
    return () => {
      hero.removeEventListener('mousemove', onMove);
      hero.removeEventListener('mouseleave', onLeave);
    };
  }, [heroContainerRef]);

  const triggerJoyCelebration = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCheerIndex((prev) => (prev + 1) % CHEER_PHRASES.length);
    setIsWaving(true);

    if (waveTimeoutRef.current !== null) {
      window.clearTimeout(waveTimeoutRef.current);
    }
    waveTimeoutRef.current = window.setTimeout(() => {
      if (speechRef.current && !reduced) {
        gsap.to(speechRef.current, {
          y: -8,
          scale: 0.8,
          opacity: 0,
          duration: 0.28,
          ease: 'power2.in',
          onComplete: () => setIsWaving(false),
        });
      } else {
        setIsWaving(false);
      }
    }, 2400);

    if (reduced) return;

    if (bodyRef.current) {
      gsap.killTweensOf(bodyRef.current, 'y,scaleX,scaleY,rotation');
      const jumpTl = gsap.timeline({
        defaults: { transformOrigin: '50% 96%' },
        onComplete: () => {
          if (!bodyRef.current) return;
          gsap.to(bodyRef.current, {
            y: -5,
            scaleY: 1.024,
            scaleX: 0.988,
            rotation: 1.4,
            duration: 1.4,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          });
        },
      });
      jumpTl
        .to(bodyRef.current, {
          y: 7,
          scaleY: 0.91,
          scaleX: 1.07,
          rotation: -3,
          duration: 0.11,
          ease: 'power2.in',
        })
        .to(bodyRef.current, {
          y: -22,
          scaleY: 1.07,
          scaleX: 0.95,
          rotation: 4.5,
          duration: 0.24,
          ease: 'power3.out',
        })
        .to(bodyRef.current, {
          y: 0,
          scaleY: 1,
          scaleX: 1,
          rotation: 0,
          duration: 0.62,
          ease: 'elastic.out(1.1, 0.45)',
        });
    }

    if (burstRef.current) {
      const particles = burstRef.current.querySelectorAll<HTMLElement>('[data-burst-star="true"]');
      particles.forEach((p, idx) => {
        const angle = (-135 + idx * 34) * (Math.PI / 180);
        const dist = 54 + (idx % 2) * 24;
        gsap.fromTo(
          p,
          { x: 0, y: 0, scale: 0.2, opacity: 1, rotation: 0 },
          {
            x: Math.cos(angle) * dist,
            y: Math.sin(angle) * dist - 14,
            scale: 1.15,
            opacity: 0,
            rotation: idx % 2 === 0 ? 150 : -150,
            duration: 0.78,
            ease: 'power3.out',
          }
        );
      });
    }

    if (speechRef.current) {
      gsap.killTweensOf(speechRef.current);
      gsap.fromTo(
        speechRef.current,
        { y: 12, scale: 0.6, opacity: 0, rotation: -8 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          rotation: -4,
          duration: 0.42,
          ease: 'back.out(2.1)',
        }
      );
    }
  };

  return (
    <div ref={stageRef} className="relative inline-flex items-end select-none">
      <div ref={parallaxWrapRef} className="relative will-change-transform">
        {/* Hand-drawn comic joy-sparks orbiting cleanly beside Baga's tufted tail & paws */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[15%] left-[1%] z-20"
        >
          <span data-idle-spark="true" className="block">
            <FourPointStar className="w-4 h-4 sm:w-5 sm:h-5" fill="#FFDA24" />
          </span>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[43%] -right-5 sm:-right-7 z-20"
        >
          <svg
            data-idle-spark="true"
            viewBox="0 0 36 32"
            className="w-6 h-5 sm:w-8 sm:h-7"
            fill="none"
          >
            <path
              d="M5 24 L13 12 M16 26 L26 16 M8 11 L15 4"
              stroke="#FFDA24"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Cheeky interactive speech tag positioned cleanly in open space beside Baga's smile */}
        <div
          ref={speechRef}
          aria-live="polite"
          style={{ opacity: 0 }}
          className={`pointer-events-none absolute top-[28%] -right-14 sm:top-[36%] sm:-right-28 lg:top-[38%] lg:-right-24 z-30 ${
            isWaving ? 'visible' : 'invisible'
          }`}
        >
          <div className="bg-[#FFDA24] text-[#0A0A0C] border-2 border-[#0A0A0C] shadow-[3px_3px_0_#0A0A0C] px-3.5 py-1.5 rounded-full font-display font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap">
            {CHEER_PHRASES[cheerIndex]}
          </div>
        </div>

        {/* Radial comic starburst particles triggered on click/tap */}
        <div
          ref={burstRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-[26%] left-[72%] z-30"
        >
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <span
              key={idx}
              data-burst-star="true"
              className="absolute top-0 left-0 opacity-0"
            >
              <FourPointStar
                className={idx % 2 === 0 ? 'w-5 h-5' : 'w-3.5 h-3.5'}
                fill={idx % 3 === 0 ? '#FFDA24' : idx % 3 === 1 ? '#FFFFFF' : '#7C3AED'}
              />
            </span>
          ))}
        </div>

        {/* Soft grounded ink shadow beneath paws */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-[18%] right-[14%] h-5 rounded-full bg-[#0A0A0C]/35 blur-[8px]"
        />

        {/* Interactive Clickable Mascot Button */}
        <button
          type="button"
          onClick={triggerJoyCelebration}
          aria-label="Say hi to Baga the Lion"
          title="Tap Baga to say hi!"
          className="pointer-events-auto group relative block cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-[#FFDA24] rounded-2xl"
        >
          <div
            ref={bodyRef}
            className="relative w-[205px] sm:w-[270px] md:w-[315px] lg:w-[365px] xl:w-[395px] aspect-[726/1019] will-change-transform"
          >
            {/* Idle Laughing Frame */}
            <img
              src="/assets/baga_lion_jolly_idle.png"
              alt="BagaBay jolly black-and-white hand-drawn lion mascot laughing happily"
              loading="eager"
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_12px_20px_rgba(10,10,12,0.22)] transition-opacity duration-150 ${
                isWaving ? 'opacity-0' : 'opacity-100'
              }`}
            />
            {/* Interactive Waving Celebration Frame */}
            <img
              src="/assets/baga_lion_jolly_wave.png"
              alt=""
              aria-hidden="true"
              loading="eager"
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-contain object-bottom scale-[1.04] drop-shadow-[0_14px_24px_rgba(10,10,12,0.26)] transition-opacity duration-150 ${
                isWaving ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>
        </button>
      </div>
    </div>
  );
}
