import { useEffect, useRef, useState } from 'react';

interface VantaBackgroundProps {
  effect?: 'net' | 'halo';
  color?: number;
  backgroundColor?: number;
  className?: string;
}

function canRunWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const cores = navigator.hardwareConcurrency;
  if (typeof cores === 'number' && cores <= 2) return false;

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function VantaBackground({
  effect = 'net',
  color = 0xffda24,
  backgroundColor = 0x7c3aed,
  className = '',
}: VantaBackgroundProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [vantaReady, setVantaReady] = useState(false);

  // Lazy-activate only when banner nears viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
        }
      },
      { rootMargin: '180px 0px', threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !inView || !canRunWebGL()) return;

    let cancelled = false;
    let instance: { destroy: () => void } | null = null;

    async function initVanta() {
      try {
        const THREEModule = await import('three');
        // Shim VertexColors for modern Three.js builds so Vanta NET runs cleanly
        const compatThree = {
          ...THREEModule,
          VertexColors:
            (THREEModule as unknown as { VertexColors?: boolean }).VertexColors ?? true,
        };
        (window as unknown as { THREE?: unknown }).THREE = compatThree;

        if (cancelled || !containerRef.current) return;

        type VantaFactory = (opts: Record<string, unknown>) => { destroy: () => void };
        const resolveFactory = (mod: unknown, key: 'NET' | 'HALO'): VantaFactory | null => {
          const m = mod as { default?: unknown };
          if (typeof mod === 'function') return mod as VantaFactory;
          if (typeof m?.default === 'function') return m.default as VantaFactory;
          if (typeof (m?.default as { default?: unknown })?.default === 'function') {
            return (m.default as { default: VantaFactory }).default;
          }
          const globalVanta = (window as unknown as { VANTA?: Record<string, VantaFactory> }).VANTA;
          return globalVanta?.[key] ?? null;
        };

        if (effect === 'halo') {
          const haloMod = await import('vanta/dist/vanta.halo.min');
          if (cancelled || !containerRef.current) return;
          const HALO = resolveFactory(haloMod, 'HALO');
          if (!HALO) return;
          instance = HALO({
            el: containerRef.current,
            THREE: compatThree,
            mouseControls: true,
            touchControls: true,
            gyroControls: false,
            minHeight: 220,
            minWidth: 220,
            baseColor: color,
            backgroundColor,
            amplitudeFactor: 1.35,
            size: 1.15,
          });
        } else {
          const netMod = await import('vanta/dist/vanta.net.min');
          if (cancelled || !containerRef.current) return;
          const NET = resolveFactory(netMod, 'NET');
          if (!NET) return;
          const isMobile = window.innerWidth < 768;
          instance = NET({
            el: containerRef.current,
            THREE: compatThree,
            mouseControls: true,
            touchControls: true,
            gyroControls: false,
            minHeight: 220,
            minWidth: 220,
            scale: 1,
            scaleMobile: 1,
            color,
            backgroundColor,
            points: isMobile ? 7 : 10,
            maxDistance: isMobile ? 19 : 22,
            spacing: isMobile ? 20 : 18,
            showDots: true,
          });
        }

        if (!cancelled) {
          setVantaReady(true);
        }
      } catch {
        // Gracefully remain on the animated SVG celestial fallback
        if (!cancelled) setVantaReady(false);
      }
    }

    initVanta();

    return () => {
      cancelled = true;
      setVantaReady(false);
      if (instance) {
        try {
          instance.destroy();
        } catch {
          // Ignore teardown errors when DOM node is already unmounted
        }
        instance = null;
      }
    };
  }, [inView, effect, color, backgroundColor]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-vanta-active={vantaReady ? 'true' : 'false'}
      data-paused={!inView ? 'true' : 'false'}
      className={`absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Lightweight Animated SVG Constellation Fallback (shown until Vanta mounts or on low-power devices) */}
      <svg
        viewBox="0 0 1200 480"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full transition-opacity duration-700 ${
          vantaReady ? 'opacity-20 pointer-events-none' : 'opacity-100'
        }`}
      >
        <g stroke="#FFDA24" strokeOpacity="0.34" strokeWidth="1.2" fill="none">
          <path d="M90 110 L240 190 L410 115 L590 245 L790 130 L980 210 L1130 95" />
          <path d="M160 365 L350 285 L590 245 L730 375 L960 325 L1120 390" />
          <path d="M240 190 L350 285 M410 115 L590 245 M790 130 L730 375" stroke="#EF302B" strokeOpacity="0.45" />
        </g>
        <g className="animate-cosmic-float">
          {[
            [90, 110, 5, '#FFDA24'],
            [240, 190, 6, '#FFFFFF'],
            [410, 115, 5, '#EF302B'],
            [590, 245, 7, '#FFDA24'],
            [790, 130, 5, '#FFFFFF'],
            [980, 210, 6, '#EF302B'],
            [1130, 95, 5, '#FFDA24'],
            [350, 285, 5, '#FFDA24'],
            [730, 375, 5, '#FFFFFF'],
            [960, 325, 6, '#FFDA24'],
          ].map(([cx, cy, r, fill], idx) => (
            <circle
              key={idx}
              cx={cx as number}
              cy={cy as number}
              r={r as number}
              fill={fill as string}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
