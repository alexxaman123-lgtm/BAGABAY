import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { isReturning } from '../../utils/scrollPosition';

gsap.registerPlugin(ScrollTrigger);

/** Home page motion pass: transforms, opacity and clip-path only. Skipped for reduced-motion users. */
export function useHomeMotion(active: boolean) {
  useEffect(() => {
    if (!active || isReturning()) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const mobile = window.matchMedia('(max-width: 900px)').matches;
      const OUT = 'expo.out';
      const q = <T extends Element>(s: string) => Array.from(document.querySelectorAll<T>(s));

      // 1. Hero: masked headline lines rise, then the rest settles in.
      const heroTl = gsap.timeline({ defaults: { ease: OUT } });
      heroTl
        .fromTo('.gallery-hero .ln > span', { yPercent: 115 }, { yPercent: 0, duration: 1.2, stagger: 0.14 }, 0.1)
        .fromTo('.gallery-hero .hero-offer, .gallery-hero .premium-button', { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.12 }, 0.7)
        .fromTo('.hero-artwork', { autoAlpha: 0, y: 50, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1.1, stagger: 0.09, clearProps: 'opacity,visibility,transform' }, 0.2);

      // 2. Hero parallax: each canvas drifts at its own speed.
      const speeds = [-70, -40, -100, -55, -25, -60];
      q<HTMLElement>('.hero-artwork').forEach((a, i) => {
        gsap.to(a, { y: (mobile ? 0.5 : 1) * speeds[i % speeds.length], ease: 'none', scrollTrigger: { trigger: '.gallery-hero', start: 'top top', end: 'bottom top', scrub: true } });
      });

      // 3. Section titles rise with a clip reveal.
      q<HTMLElement>('.product-rail-head h2, .reviews-section h2').forEach((h) => {
        gsap.fromTo(h, { clipPath: 'inset(0% 0% 100% 0%)', y: 34 }, { clipPath: 'inset(0% 0% -20% 0%)', y: 0, duration: 1, ease: OUT, scrollTrigger: { trigger: h, start: 'top 90%', once: true } });
      });

      ScrollTrigger.refresh();
    });
    return () => mm.revert();
  }, [active]);
}
