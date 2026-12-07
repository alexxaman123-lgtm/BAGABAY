import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { FourPointStar } from './CelestialDoodles';

const MARQUEE_ITEMS = [
  { text: 'Good vibes', italic: false },
  { text: 'Great walls', italic: true },
  { text: 'Cosmic energy', italic: false },
  { text: 'Original art', italic: true },
  { text: 'A little cosmic', italic: false },
  { text: 'A lot iconic', italic: true },
];

export function BrandMarquee() {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useGSAP(
    () => {
      const track = trackRef.current;
      const wrapper = wrapperRef.current;
      if (!track || !wrapper) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const tween = gsap.to(track, {
        xPercent: -50,
        duration: 22,
        ease: 'none',
        repeat: -1,
      });
      tweenRef.current = tween;

      const stars = track.querySelectorAll<SVGElement>('[data-marquee-star="true"]');
      const starTween = gsap.to(stars, {
        rotation: 360,
        duration: 9,
        ease: 'none',
        repeat: -1,
        transformOrigin: '50% 50%',
      });

      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true;
          if (visible) {
            tween.play();
            starTween.play();
          } else {
            tween.pause();
            starTween.pause();
          }
        },
        { threshold: 0.01 }
      );
      io.observe(wrapper);

      return () => {
        io.disconnect();
        tween.kill();
        starTween.kill();
        tweenRef.current = null;
      };
    },
    { scope: wrapperRef }
  );

  const handleSlowDown = () => {
    if (tweenRef.current) {
      gsap.to(tweenRef.current, { timeScale: 0.28, duration: 0.45, ease: 'power2.out' });
    }
  };

  const handleResumeSpeed = () => {
    if (tweenRef.current) {
      gsap.to(tweenRef.current, { timeScale: 1, duration: 0.55, ease: 'power2.out' });
    }
  };

  return (
    <div
      ref={wrapperRef}
      aria-label="BagaBay brand highlights"
      onMouseEnter={handleSlowDown}
      onMouseLeave={handleResumeSpeed}
      className="bg-[#231F1C] text-[#F7F2E9] border-b border-[#D8BE91]/25 overflow-hidden py-3.5 sm:py-4 select-none"
    >
      <div ref={trackRef} className="flex items-center w-max will-change-transform">
        {[0, 1].map((dup) => (
          <div
            key={dup}
            aria-hidden={dup === 1 ? 'true' : undefined}
            className="flex items-center shrink-0"
          >
            {MARQUEE_ITEMS.map((item, idx) => (
              <div key={`${dup}-${idx}`} className="flex items-center shrink-0">
                <span
                  className={
                    item.italic
                      ? 'font-editorial-italic text-lg sm:text-xl text-[#D8BE91] px-4 sm:px-6 whitespace-nowrap'
                      : 'font-display font-bold text-base sm:text-lg tracking-tight text-[#F7F2E9] px-4 sm:px-6 whitespace-nowrap'
                  }
                >
                  {item.text}
                </span>
                <span data-marquee-star="true" className="inline-flex items-center justify-center">
                  <FourPointStar
                    className="w-4 h-4 shrink-0"
                    fill={idx % 3 === 0 ? '#71342F' : idx % 3 === 1 ? '#D8BE91' : '#35483E'}
                  />
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
