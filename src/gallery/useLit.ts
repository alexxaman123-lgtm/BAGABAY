import { useLayoutEffect, useRef } from 'react';
import { isReturning } from '../utils/scrollPosition';

/** Marks a section `data-lit` the first time it is seen. CSS raises the lights and hangs the canvases, then everything stays still. */
export function useLit<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // Before the first paint, so a page the visitor comes back to is already hung.
  const returning = useRef(isReturning());
  useLayoutEffect(() => {
    const section = ref.current;
    if (!section) return;
    const light = (how = '') => section.setAttribute('data-lit', how);
    if (returning.current || !('IntersectionObserver' in window)) { light('already'); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { light(); observer.disconnect(); } }, { rootMargin: '0px 0px -18% 0px' });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  return ref;
}
