import { useEffect, useInsertionEffect, type RefObject } from 'react';
import { pauseSmoothing } from './scrollPosition';
import './heldPage.css';

/**
 * While a product lies over a page, that page holds still, and the scrollbar in its place belongs to the product.
 * Runs before anything is measured, so the product has its final width from its first frame and the page keeps its own.
 */
export function useHeldPage(held: boolean): void {
  useInsertionEffect(() => {
    if (!held) return;
    const root = document.documentElement, bar = window.innerWidth - root.clientWidth;
    pauseSmoothing(true);
    if (bar > 0) { root.style.setProperty('--bar', bar + 'px'); root.setAttribute('data-held', ''); }
    return () => { pauseSmoothing(false); root.removeAttribute('data-held'); root.style.removeProperty('--bar'); };
  }, [held]);
}

/** The offer bar and the menu lie above an open product. A wheel or a finger that starts on them scrolls the product too. */
export function useScrollFromAbove(sheet: RefObject<HTMLElement | null>, open: boolean): void {
  useEffect(() => {
    if (!open) return;
    const above = document.querySelectorAll<HTMLElement>('.promo-bar, .hdr');
    let goal = 0, last = 0, finger = 0;
    const wheel = (event: WheelEvent) => {
      const view = sheet.current;
      if (!view || event.ctrlKey || view.hasAttribute('data-leaving')) return;
      event.preventDefault(); event.stopPropagation();
      const step = event.deltaY * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? view.clientHeight : 1), now = performance.now();
      goal = Math.max(0, Math.min(view.scrollHeight - view.clientHeight, (now - last < 400 ? goal : view.scrollTop) + step)); last = now;
      // A mouse wheel moves in notches, which glide; a trackpad already sends a glide of its own.
      view.scrollTo({ top: goal, behavior: Math.abs(step) < 60 || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    };
    const down = (event: TouchEvent) => { finger = event.touches[0].clientY; };
    const move = (event: TouchEvent) => {
      const view = sheet.current;
      if (!view || event.touches.length > 1 || view.hasAttribute('data-leaving')) return;
      if (event.cancelable) event.preventDefault();
      view.scrollTop += finger - event.touches[0].clientY; finger = event.touches[0].clientY;
    };
    above.forEach(bar => { bar.addEventListener('wheel', wheel, { passive: false }); bar.addEventListener('touchstart', down, { passive: true }); bar.addEventListener('touchmove', move, { passive: false }); });
    return () => above.forEach(bar => { bar.removeEventListener('wheel', wheel); bar.removeEventListener('touchstart', down); bar.removeEventListener('touchmove', move); });
  }, [open, sheet]);
}
