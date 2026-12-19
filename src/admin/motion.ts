import { useEffect, useRef } from 'react';

const clamp = (x: number) => Math.max(-1, Math.min(1, x));

/** Anchor the reveal at the nearest point in the drawer, even when More is across the screen. */
export function revealDrawer(panel: HTMLElement, trigger: DOMRect) {
  if (!panel.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = panel.getBoundingClientRect();
  const x = trigger.left + trigger.width / 2 - box.left, y = trigger.top + trigger.height / 2 - box.top;
  const anchor = Math.max(0, Math.min(x, box.width)) + 'px ' + Math.max(0, Math.min(y, box.height)) + 'px';
  const opening = panel.animate([
    { transformOrigin: x + 'px ' + y + 'px', transform: 'scale(.6)', opacity: .3, clipPath: 'circle(22px at ' + anchor + ')' },
    { transformOrigin: x + 'px ' + y + 'px', transform: 'scale(1)', opacity: 1, clipPath: 'circle(145% at ' + anchor + ')' },
  ], { duration: 390, easing: 'cubic-bezier(.2,.78,.18,1)' });
  return () => opening.cancel();
}

/** One listener for the workspace. Keep movement out of React and stop rendering as soon as it settles. */
export function useWorkspaceMotion() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current!;
    const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let target: HTMLElement | null = null, frame = 0;
    let prevX = 0, prevY = 0, time = 0, vx = 0, vy = 0;
    const clear = () => {
      cancelAnimationFrame(frame);
      frame = vx = vy = time = 0;
      target?.removeEventListener('pointerleave', clear);
      for (const prop of ['--light-x', '--light-y', '--pull-x', '--pull-y', '--pitch', '--yaw']) target?.style.removeProperty(prop);
      target = null;
    };
    const settle = () => {
      if (!target?.isConnected) { clear(); return; }
      target.style.setProperty('--pitch', (-vy * 4).toFixed(2) + 'deg');
      target.style.setProperty('--yaw', (vx * 5).toFixed(2) + 'deg');
      vx *= .78;
      vy *= .78;
      frame = Math.abs(vx) + Math.abs(vy) > .005 ? requestAnimationFrame(settle) : 0;
    };
    const move = (event: PointerEvent) => {
      if (!enabled.matches || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>('.bb-kpis button, button.adm-primary:not(:disabled)');
      if (target !== next) {
        clear();
        target = next;
        target?.addEventListener('pointerleave', clear);
      }
      if (!target) return;
      const box = target.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
      target.style.setProperty('--light-x', x * 100 + '%');
      target.style.setProperty('--light-y', y * 100 + '%');
      if (target.classList.contains('adm-primary')) {
        target.style.setProperty('--pull-x', clamp(x * 2 - 1) * 5 + 'px');
        target.style.setProperty('--pull-y', clamp(y * 2 - 1) * 3 + 'px');
      } else {
        const dt = Math.max(8, event.timeStamp - time);
        if (time) {
          vx = clamp((event.clientX - prevX) / dt);
          vy = clamp((event.clientY - prevY) / dt);
          if (!frame) frame = requestAnimationFrame(settle);
        }
        prevX = event.clientX;
        prevY = event.clientY;
        time = event.timeStamp;
      }
    };
    node.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('blur', clear);
    enabled.addEventListener('change', clear);
    return () => {
      clear();
      node.removeEventListener('pointermove', move);
      window.removeEventListener('blur', clear);
      enabled.removeEventListener('change', clear);
    };
  }, []);
  return root;
}
