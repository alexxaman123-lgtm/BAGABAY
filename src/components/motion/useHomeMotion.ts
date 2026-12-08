import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/** Wrap each word of an element in a span (keeps child elements such as <em>). Returns a restore function. */
function splitWords(el: HTMLElement) {
  const original = el.innerHTML;
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        (child.textContent ?? '').split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const s = document.createElement('span');
          s.className = 'mw';
          s.textContent = part;
          frag.appendChild(s);
        });
        node.replaceChild(frag, child);
      } else walk(child);
    });
  };
  walk(el);
  return { words: Array.from(el.querySelectorAll<HTMLElement>('.mw')), restore: () => { el.innerHTML = original; } };
}

/** Home page motion pass: transforms, opacity and clip-path only. Skipped for reduced-motion users. */
export function useHomeMotion(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const mm = gsap.matchMedia();
    const restores: Array<() => void> = [];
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

      // 3. Category cards: image opens with a clip-path wipe, then settles with a slow zoom.
      q<HTMLElement>('.category-art').forEach((art) => {
        gsap.fromTo(art, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: art, start: 'top 88%', once: true } });
        const img = art.querySelector('img');
        if (img) gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: art, start: 'top bottom', end: 'bottom top', scrub: true } });
      });

      // 4. Section titles rise with a clip reveal.
      q<HTMLElement>('.product-rail-head h2, .reviews-section h2').forEach((h) => {
        gsap.fromTo(h, { clipPath: 'inset(0% 0% 100% 0%)', y: 34 }, { clipPath: 'inset(0% 0% -20% 0%)', y: 0, duration: 1, ease: OUT, scrollTrigger: { trigger: h, start: 'top 90%', once: true } });
      });

      // 5. Product cards rise in with a small stagger and tilt.
      const cards = q<HTMLElement>('.product-rail-item');
      gsap.set(cards, { autoAlpha: 0, y: 70 });
      ScrollTrigger.batch(cards, {
        start: 'top 94%', once: true, batchMax: 6, interval: 0.08,
        onEnter: (els) => gsap.fromTo(els, { rotation: (i: number) => (i % 3 - 1) * 2.2 }, { autoAlpha: 1, y: 0, rotation: 0, duration: 0.95, ease: 'power3.out', stagger: 0.07, overwrite: true, clearProps: 'transform' }),
      });

      // 6. Brand line lights up word by word.
      const brand = document.querySelector<HTMLElement>('.brand-statement h2');
      if (brand) {
        const { words, restore } = splitWords(brand);
        restores.push(restore);
        gsap.fromTo(words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.12, scrollTrigger: { trigger: brand, start: 'top 85%', end: 'bottom 55%', scrub: true } });
      }
      ScrollTrigger.refresh();
    });
    return () => { mm.revert(); restores.forEach((r) => r()); };
  }, [active]);
}
