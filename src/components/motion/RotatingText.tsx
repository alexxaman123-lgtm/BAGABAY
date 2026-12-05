import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

interface RotatingTextProps {
  phrases: string[];
  intervalMs?: number;
  className?: string;
}

export function RotatingText({
  phrases,
  intervalMs = 3800,
  className = '',
}: RotatingTextProps) {
  const [index, setIndex] = useState(0);
  const textRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (phrases.length <= 1) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % phrases.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [phrases.length, intervalMs]);

  useGSAP(
    () => {
      const el = textRef.current;
      if (!el) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      gsap.fromTo(
        el,
        { yPercent: 90, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    },
    { dependencies: [index] }
  );

  return (
    <span className={`inline-block overflow-hidden align-middle ${className}`}>
      <span ref={textRef} className="inline-block will-change-transform">
        {phrases[index] ?? ''}
      </span>
    </span>
  );
}
