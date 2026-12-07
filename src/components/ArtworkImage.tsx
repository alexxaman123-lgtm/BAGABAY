import { useEffect, useState } from 'react';
import { validateSafeImageUrl } from '../utils/sanitize';

interface ArtworkImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'auto' | 'low';
}

function CosmicPlaceholderPlate({
  slotKey,
  alt,
  category,
}: {
  slotKey: string;
  alt: string;
  category?: string;
}) {
  const isGod = slotKey.includes('god-') || category === 'God Artworks';
  const isReligious = slotKey.includes('religious-') || category === 'Religious Artworks';

  const bgColor = isGod ? '#71342F' : isReligious ? '#35483E' : '#D8BE91';
  const inkColor = isGod || isReligious ? '#F7F2E9' : '#231F1C';
  const accentColor = isGod ? '#D8BE91' : isReligious ? '#D8BE91' : '#71342F';

  const cleanTitle = alt.replace(/\s*framed.*$/i, '').slice(0, 28);

  return (
    <div
      role="img"
      aria-label={`${alt} (temporary studio artwork placeholder)`}
      className="w-full h-full bg-[#302925] flex items-center justify-center p-[8%]"
    >
      <div className="w-full h-full bg-[#231F1C] p-[3.5%] rounded-[4px] border border-[#F7F2E9]/15 shadow-[0_10px_24px_rgba(0,0,0,0.45)]">
        <div className="w-full h-full bg-[#302925] p-[5%] flex items-center justify-center">
          <svg viewBox="0 0 300 400" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <rect width="300" height="400" fill={bgColor} />
            <rect
              x="14"
              y="14"
              width="272"
              height="372"
              fill="none"
              stroke={inkColor}
              strokeWidth="2"
              strokeOpacity="0.85"
            />

            {/* Playful Celestial Illustration Placeholder */}
            <g transform="translate(150 172)">
              <circle r="76" fill="none" stroke={inkColor} strokeWidth="1.8" strokeDasharray="5 6" />
              <circle r="48" fill={accentColor} stroke="#231F1C" strokeWidth="2.5" />
              <ellipse
                cx="0"
                cy="0"
                rx="88"
                ry="24"
                transform="rotate(-18)"
                fill="none"
                stroke="#231F1C"
                strokeWidth="3"
              />
              <path
                d="M0 -18 L4 -4 L18 0 L4 4 L0 18 L-4 4 L-18 0 L-4 -4 Z"
                fill={bgColor === '#D8BE91' ? '#F7F2E9' : '#231F1C'}
              />
              <circle cx="-62" cy="-54" r="6" fill={inkColor} />
              <circle cx="68" cy="48" r="5" fill={accentColor} stroke="#231F1C" strokeWidth="2" />
            </g>

            <text
              x="150"
              y="308"
              textAnchor="middle"
              fill={inkColor}
              fontFamily="Space Grotesk, sans-serif"
              fontSize="9"
              fontWeight="700"
              letterSpacing="2.4"
            >
              TEMPORARY PLACEHOLDER
            </text>
            <text
              x="150"
              y="334"
              textAnchor="middle"
              fill={inkColor}
              fontFamily="Bricolage Grotesque, sans-serif"
              fontSize="15"
              fontWeight="700"
            >
              {cleanTitle}
            </text>
            <text
              x="150"
              y="356"
              textAnchor="middle"
              fill={inkColor}
              fillOpacity="0.78"
              fontFamily="Space Grotesk, sans-serif"
              fontSize="9"
              letterSpacing="1.6"
            >
              UPLOAD ARTWORK IN ADMIN
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

export function ArtworkImage({
  src,
  alt,
  category,
  className = 'w-full h-full object-cover',
  loading = 'lazy',
  fetchPriority = 'auto',
}: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (
    !src ||
    src.startsWith('slot:') ||
    src.startsWith('svg:') ||
    !validateSafeImageUrl(src) ||
    failed
  ) {
    return <CosmicPlaceholderPlate slotKey={src || 'slot:default'} alt={alt} category={category} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
