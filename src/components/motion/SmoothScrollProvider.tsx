import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { HEADER_SPACE, setSmoothing } from '../../utils/scrollPosition';

gsap.registerPlugin(ScrollTrigger);

interface SmoothScrollContextValue {
  scrollToTarget: (target: string | HTMLElement) => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  scrollToTarget: (target) => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  },
});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;

    // Preserve native momentum scrolling on touch/mobile and reduced-motion devices
    if (prefersReduced || !isFinePointer) {
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    lenisRef.current = lenis;
    setSmoothing(lenis);

    lenis.on('scroll', ScrollTrigger.update);

    // Lenis keeps its own clock, so GSAP can go on absorbing long frames instead of skipping ahead in its animations.
    const onTick = () => lenis.raf(performance.now());

    gsap.ticker.add(onTick);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
      lenisRef.current = null;
      setSmoothing(null);
    };
  }, []);

  const scrollToTarget = useCallback((target: string | HTMLElement) => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!(el instanceof HTMLElement)) return;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -HEADER_SPACE, duration: 1.1 });
    } else {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - HEADER_SPACE, behavior: calm ? 'instant' : 'smooth' });
    }
  }, []);

  return (
    <SmoothScrollContext.Provider value={{ scrollToTarget }}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
