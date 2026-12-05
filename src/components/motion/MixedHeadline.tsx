import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger);

interface MixedHeadlineProps {
  as?: 'h1' | 'h2' | 'h3';
  id?: string;
  uprightText: string;
  italicText: string;
  size?: 'hero' | 'section' | 'banner' | 'compact';
  layout?: 'stacked' | 'inline';
  uprightClass?: string;
  italicClass?: string;
  className?: string;
  trigger?: 'mount' | 'scroll';
  animKey?: string | number;
}

const SIZE_MAP: Record<NonNullable<MixedHeadlineProps['size']>, string> = {
  hero: 'type-hero',
  section: 'type-section',
  banner: 'type-banner',
  compact: 'type-compact',
};

export function MixedHeadline({
  as: Tag = 'h2',
  id,
  uprightText,
  italicText,
  size = 'section',
  layout = 'stacked',
  uprightClass = 'text-[#181818]',
  italicClass = 'text-[#EF302B]',
  className = '',
  trigger = 'scroll',
  animKey,
}: MixedHeadlineProps) {
  const rootRef = useRef<HTMLHeadingElement | null>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const uprightEl = root.querySelector<HTMLElement>('[data-mixed="upright"]');
      const italicEl = root.querySelector<HTMLElement>('[data-mixed="italic"]');
      if (!uprightEl || !italicEl) return;

      const scrollConfig =
        trigger === 'scroll'
          ? {
              scrollTrigger: {
                trigger: root,
                start: 'top 88%',
                once: true,
              },
            }
          : {};

      const tl = gsap.timeline(scrollConfig);
      tl.fromTo(
        uprightEl,
        { yPercent: 105, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      ).fromTo(
        italicEl,
        { yPercent: 112, opacity: 0, skewY: 2.5 },
        {
          yPercent: 0,
          opacity: 1,
          skewY: 0,
          duration: 0.78,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
        '-=0.48'
      );
    },
    { scope: rootRef, dependencies: [animKey, uprightText, italicText] }
  );

  const isInline = layout === 'inline';

  return (
    <Tag id={id} ref={rootRef} className={`${SIZE_MAP[size]} ${className}`}>
      <span
        className={`${
          isInline ? 'inline-block mr-[0.22em]' : 'block'
        } overflow-hidden pb-[0.06em] -mb-[0.06em]`}
      >
        <span
          data-mixed="upright"
          className={`inline-block font-display font-bold tracking-[-0.03em] will-change-transform ${uprightClass}`}
        >
          {uprightText}
        </span>
      </span>
      <span
        className={`${
          isInline ? 'inline-block' : 'block'
        } overflow-hidden pb-[0.1em] -mb-[0.1em]`}
      >
        <span
          data-mixed="italic"
          className={`inline-block font-editorial-italic font-medium tracking-[-0.015em] will-change-transform ${italicClass}`}
        >
          {italicText}
        </span>
      </span>
    </Tag>
  );
}
