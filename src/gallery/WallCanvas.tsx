import type { CSSProperties } from 'react';
import { artworkSources, smallArtwork } from '../catalog/editorial';
import type { CanvasFamily } from '../types/commerce';

const RATIO: Record<CanvasFamily, number> = { portrait: .715, landscape: 1.5, square: 1 };

/** A canvas hanging on the wall: the untouched artwork, its wrapped edges and its shadow. Plain CSS, so dozens can share a page. */
export function WallCanvas({ src, alt = '', family = 'portrait', eager = false, sizes }: { src: string; alt?: string; family?: CanvasFamily; eager?: boolean; sizes?: string }) {
  const edge = smallArtwork(src).replace(/["\\\n\r]/g, encodeURIComponent);
  return <span className="wc" style={{ '--ratio': RATIO[family], '--art': `url("${edge}")` } as CSSProperties}>
    <i className="wc-shadow" aria-hidden="true" />
    {(['left', 'right', 'top', 'bottom'] as const).map(side => <i key={side} className={`wc-edge wc-${side}`} aria-hidden="true" />)}
    <img src={src} srcSet={sizes && artworkSources(src, family)} sizes={sizes} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
      onLoad={event => { const image = event.currentTarget; if (image.naturalHeight) image.parentElement?.style.setProperty('--ratio', String(image.naturalWidth / image.naturalHeight)); }} />
  </span>;
}
