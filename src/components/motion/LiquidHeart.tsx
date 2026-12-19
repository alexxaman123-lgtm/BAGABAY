import { useLayoutEffect, useRef } from 'react';
import { Heart } from 'lucide-react';

/** Keep the original outline and colour. Only a new save sends a wave through the fill. */
export function LiquidHeart({ saved, size }: { saved: boolean; size: number }) {
  const previous = useRef(saved), root = useRef<HTMLSpanElement>(null), liquid = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const added = saved && !previous.current;
    previous.current = saved;
    const icon = root.current, fill = liquid.current;
    if (!added || !icon?.animate || !fill || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const wave = fill.animate([
      { clipPath: 'polygon(0 95%,25% 88%,50% 93%,75% 98%,100% 94%,100% 100%,0 100%)' },
      { clipPath: 'polygon(0 48%,25% 56%,50% 52%,75% 39%,100% 46%,100% 100%,0 100%)' },
      { clipPath: 'polygon(0 18%,25% 8%,50% 15%,75% 22%,100% 12%,100% 100%,0 100%)' },
      { clipPath: 'polygon(0 0,25% 0,50% 0,75% 0,100% 0,100% 100%,0 100%)' },
    ], { duration: 420, easing: 'ease-out' });
    const pop = icon.animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.12,.78)' }, { transform: 'scale(1.28,1.35)' },
      { transform: 'scale(.96)' }, { transform: 'scale(1)' },
    ], { duration: 520, easing: 'ease-out' });
    return () => { wave.cancel(); pop.cancel(); };
  }, [saved]);
  return <span ref={root} aria-hidden="true" style={{ display: 'grid', position: 'relative', pointerEvents: 'none' }}>
    <Heart size={size} />
    {saved && <Heart ref={liquid} size={size} fill="currentColor" stroke="none" style={{ position: 'absolute', inset: 0 }} />}
  </span>;
}
