import { useEffect, useRef } from 'react';

/** Marks a section `data-lit` the first time it is seen. CSS raises the lights and hangs the canvases, then everything stays still. */
export function useLit<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const light = () => section.setAttribute('data-lit', '');
    if (!('IntersectionObserver' in window)) { light(); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { light(); observer.disconnect(); } }, { rootMargin: '0px 0px -18% 0px' });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  return ref;
}
