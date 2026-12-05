import { useId, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

interface CircularTextProps {
  text: string;
  size?: number;
  spinDuration?: number;
  textColor?: string;
  centerFill?: string;
  className?: string;
}

export function CircularText({
  text,
  size = 112,
  spinDuration = 18,
  textColor = '#181818',
  centerFill = '#FFDA24',
  className = '',
}: CircularTextProps) {
  const pathId = useId();
  const ringRef = useRef<SVGSVGElement | null>(null);

  useGSAP(
    () => {
      const el = ringRef.current;
      if (!el) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const tween = gsap.to(el, {
        rotation: 360,
        duration: spinDuration,
        ease: 'none',
        repeat: -1,
        transformOrigin: '50% 50%',
      });

      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true;
          if (visible) tween.play();
          else tween.pause();
        },
        { threshold: 0.05 }
      );
      io.observe(el);

      return () => {
        io.disconnect();
        tween.kill();
      };
    },
    { scope: ringRef, dependencies: [spinDuration] }
  );

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none pointer-events-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        ref={ringRef}
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className="w-full h-full will-change-transform"
      >
        <defs>
          <path
            id={pathId}
            d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
          />
        </defs>
        <circle cx="60" cy="60" r="56" fill={centerFill} stroke={textColor} strokeWidth="1.5" />
        <text
          fill={textColor}
          fontSize="9.3"
          fontWeight="700"
          letterSpacing="2.1"
          fontFamily="Space Grotesk, sans-serif"
        >
          <textPath href={`#${pathId}`} startOffset="0%">
            {text}
          </textPath>
        </text>
        {/* Center four-point cosmic star */}
        <path
          d="M60 44 L63.5 56.5 L76 60 L63.5 63.5 L60 76 L56.5 63.5 L44 60 L56.5 56.5 Z"
          fill={textColor}
        />
      </svg>
    </div>
  );
}
