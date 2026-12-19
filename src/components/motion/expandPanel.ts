/** Open from the actual trigger, keeping the search field at its final text size. */
export function expandPanel(panel: HTMLElement, trigger: DOMRect) {
  if (!panel.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = panel.getBoundingClientRect();
  const x = trigger.left + trigger.width / 2 - (box.left + box.width / 2);
  const y = trigger.top + trigger.height / 2 - (box.top + 32);
  const side = Math.max(0, (box.width - trigger.width) / 2);
  const start = Math.max(0, 32 - trigger.height / 2);
  const bottom = Math.max(0, box.height - 64 + start);
  const opening = panel.animate([
    { transform: 'translate(' + x + 'px,' + y + 'px)', clipPath: 'inset(' + start + 'px ' + side + 'px ' + bottom + 'px round 24px)', opacity: .4 },
    { transform: 'translate(0,0)', clipPath: 'inset(0 0 ' + Math.max(0, box.height - 82) + 'px round 18px)', opacity: 1, offset: .48 },
    { transform: 'translate(0,0)', clipPath: 'inset(0 round 14px)', opacity: 1 },
  ], { duration: 420, easing: 'cubic-bezier(.22,.8,.28,1)' });
  return () => opening.cancel();
}
