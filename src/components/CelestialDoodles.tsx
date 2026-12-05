import type { ZodiacSignInfo as ZodiacSign } from '../catalog/zodiacSigns';

export function FourPointStar({
  className = 'w-5 h-5',
  fill = 'currentColor',
}: {
  className?: string;
  fill?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M16 1 L19.4 12.6 L31 16 L19.4 19.4 L16 31 L12.6 19.4 L1 16 L12.6 12.6 Z"
        fill={fill}
      />
    </svg>
  );
}

export function SaturnDoodle({
  className = 'w-16 h-12',
  planetColor = '#EF302B',
  ringColor = '#181818',
  stripeColor = '#FFDA24',
}: {
  className?: string;
  planetColor?: string;
  ringColor?: string;
  stripeColor?: string;
}) {
  return (
    <svg viewBox="0 0 96 64" className={className} aria-hidden="true">
      <ellipse
        cx="48"
        cy="34"
        rx="42"
        ry="13"
        transform="rotate(-16 48 34)"
        fill="none"
        stroke={ringColor}
        strokeWidth="3"
      />
      <circle cx="48" cy="32" r="19" fill={planetColor} stroke={ringColor} strokeWidth="2.6" />
      <path
        d="M31 28 Q48 23 65 29"
        fill="none"
        stroke={stripeColor}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M32 37 Q48 33 64 38"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M12 46 Q48 53 86 24"
        fill="none"
        stroke={ringColor}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CrescentMoonDoodle({
  className = 'w-12 h-12',
  fill = '#FFDA24',
  stroke = '#181818',
}: {
  className?: string;
  fill?: string;
  stroke?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M38 10 A22 22 0 1 0 54 44 A17 17 0 1 1 38 10 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M46 15 L48 20 L53 22 L48 24 L46 29 L44 24 L39 22 L44 20 Z"
        fill={stroke}
      />
    </svg>
  );
}

export function RadiantSunDoodle({
  className = 'w-14 h-14',
  fill = '#FFDA24',
  stroke = '#181818',
}: {
  className?: string;
  fill?: string;
  stroke?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = i * 30;
        return (
          <line
            key={angle}
            x1="32"
            y1="4"
            x2="32"
            y2="12"
            stroke={stroke}
            strokeWidth="2.6"
            strokeLinecap="round"
            transform={`rotate(${angle} 32 32)`}
          />
        );
      })}
      <circle cx="32" cy="32" r="14" fill={fill} stroke={stroke} strokeWidth="2.6" />
      <circle cx="27.5" cy="30" r="1.6" fill={stroke} />
      <circle cx="36.5" cy="30" r="1.6" fill={stroke} />
      <path
        d="M27.5 35.5 Q32 39.5 36.5 35.5"
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const ELEMENT_ACCENT: Record<
  ZodiacSign['element'],
  { bg: string; ink: string; accent: string }
> = {
  Fire: { bg: '#EF302B', ink: '#FFFFFF', accent: '#FFDA24' },
  Earth: { bg: '#FFDA24', ink: '#0A0A0C', accent: '#EF302B' },
  Air: { bg: '#7C3AED', ink: '#FFFFFF', accent: '#FFDA24' },
  Water: { bg: '#141418', ink: '#FFFFFF', accent: '#FFDA24' },
};

/**
 * Original playful hand-drawn SVG illustration for each of the 12 zodiac signs.
 * Uses pure vector paths so it never falls back to system color emojis.
 */
export function ZodiacSignArtwork({
  sign,
  className = 'w-14 h-14',
}: {
  sign: ZodiacSign;
  className?: string;
}) {
  const palette = ELEMENT_ACCENT[sign.element];

  return (
    <svg viewBox="0 0 72 72" className={className} aria-hidden="true">
      <rect
        x="2"
        y="2"
        width="68"
        height="68"
        rx="14"
        fill={palette.bg}
        stroke="#0A0A0C"
        strokeWidth="2"
      />
      {/* Tiny decorative corner star */}
      <path
        d="M57 11 L58.4 14.6 L62 16 L58.4 17.4 L57 21 L55.6 17.4 L52 16 L55.6 14.6 Z"
        fill={palette.accent}
      />

      {sign.id === 'aries' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 53 L36 30 C36 20 26 16 20 21 C15 25 18 32 24 31" />
          <path d="M36 30 C36 20 46 16 52 21 C57 25 54 32 48 31" />
          <circle cx="36" cy="53" r="3" fill={palette.accent} stroke="none" />
        </g>
      )}

      {sign.id === 'taurus' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="36" cy="43" r="12" fill={palette.accent} fillOpacity="0.22" />
          <path d="M21 19 C22 28 28 31 36 31 C44 31 50 28 51 19" />
          <circle cx="36" cy="43" r="3" fill={palette.accent} stroke="none" />
        </g>
      )}

      {sign.id === 'gemini' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round">
          <path d="M20 21 Q36 27 52 21" />
          <path d="M20 52 Q36 46 52 52" />
          <line x1="29" y1="24" x2="29" y2="49" />
          <line x1="43" y1="24" x2="43" y2="49" />
          <circle cx="29" cy="36" r="3" fill={palette.accent} stroke="none" />
          <circle cx="43" cy="36" r="3" fill={palette.accent} stroke="none" />
        </g>
      )}

      {sign.id === 'cancer' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round">
          <circle cx="25" cy="28" r="6" fill={palette.accent} />
          <path d="M26 22 C39 18 51 24 53 33" />
          <circle cx="47" cy="44" r="6" fill={palette.accent} />
          <path d="M46 50 C33 54 21 48 19 39" />
        </g>
      )}

      {sign.id === 'leo' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round">
          <circle cx="26" cy="42" r="7" fill={palette.accent} />
          <path d="M31 37 C29 22 44 17 48 27 C52 37 41 47 47 52 C51 55 56 51 55 47" />
        </g>
      )}

      {sign.id === 'virgo' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 25 L18 47 M18 31 C22 23 29 24 29 32 L29 47 M29 31 C33 23 40 24 40 32 L40 47" />
          <path d="M40 32 C46 25 54 28 51 39 C48 48 39 52 34 54" />
          <path d="M42 42 L54 53" stroke={palette.accent} />
        </g>
      )}

      {sign.id === 'libra' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round">
          <line x1="18" y1="50" x2="54" y2="50" stroke={palette.accent} />
          <line x1="18" y1="42" x2="27" y2="42" />
          <line x1="45" y1="42" x2="54" y2="42" />
          <path d="M27 42 A10 10 0 1 1 45 42" />
        </g>
      )}

      {sign.id === 'scorpio' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 24 L18 46 M18 30 C22 22 29 23 29 31 L29 46 M29 30 C33 22 40 23 40 31 L40 45 C40 52 47 53 53 47" />
          <path d="M47 46 L54 46 L52 53" stroke={palette.accent} />
        </g>
      )}

      {sign.id === 'sagittarius' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="20" y1="52" x2="51" y2="21" />
          <polyline points="37,21 51,21 51,35" />
          <line x1="24" y1="36" x2="36" y2="48" stroke={palette.accent} />
        </g>
      )}

      {sign.id === 'capricorn' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 24 L26 48 L35 28 C40 20 49 23 47 34 C45 43 38 47 42 52 C46 56 54 51 54 44 C54 38 47 37 44 42" />
          <circle cx="49" cy="44" r="2.5" fill={palette.accent} stroke="none" />
        </g>
      )}

      {sign.id === 'aquarius' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="17,31 24,24 31,31 38,24 45,31 53,24" />
          <polyline points="17,45 24,38 31,45 38,38 45,45 53,38" stroke={palette.accent} />
        </g>
      )}

      {sign.id === 'pisces' && (
        <g fill="none" stroke={palette.ink} strokeWidth="3.2" strokeLinecap="round">
          <path d="M23 19 C32 28 32 44 23 53" />
          <path d="M49 19 C40 28 40 44 49 53" />
          <line x1="19" y1="36" x2="53" y2="36" stroke={palette.accent} />
        </g>
      )}
    </svg>
  );
}
