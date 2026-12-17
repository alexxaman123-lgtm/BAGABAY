import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { GalleryImage } from '../types/commerce';
import type { Finish } from '../gallery/finish';

/**
 * Photographs uploaded in admin for this artwork. The ones taken of the chosen finish come first, then those that suit
 * any finish; photographs of other finishes are left out. Swipe the strip, or open one to see it large.
 */
export function FinishPhotos({ gallery, finish, title }: { gallery?: GalleryImage[]; finish: Finish; title: string }) {
  const photos = (gallery ?? []).filter(p => !p.finish || p.finish === finish).sort((a, b) => Number(b.finish === finish) - Number(a.finish === finish));
  const [open, setOpen] = useState<number | null>(null), dialog = useRef<HTMLDialogElement>(null), strip = useRef<HTMLDivElement>(null);
  useEffect(() => { strip.current?.scrollTo({ left: 0, behavior: 'smooth' }); }, [finish]);
  useEffect(() => { const d = dialog.current; if (!d) return; if (open !== null && !d.open) d.showModal(); if (open === null && d.open) d.close(); }, [open]);
  if (!photos.length) return null;
  const step = (by: number) => setOpen(i => i === null ? i : (i + by + photos.length) % photos.length);
  return <div className="gp-photos">
    <div ref={strip} className="gp-photos-strip" role="list" aria-label={'Photographs of ' + title}>
      {photos.map((p, i) => <button key={p.url + i} type="button" role="listitem" onClick={() => setOpen(i)} aria-label={'Open photograph ' + (i + 1) + (p.label ? ': ' + p.label : '')}><img src={p.url} alt={p.label || title} loading="lazy" decoding="async" draggable={false} /></button>)}
    </div>
    <dialog ref={dialog} className="gp-lightbox" aria-label={'Photographs of ' + title} onClose={() => setOpen(null)} onClick={e => { if (e.target === e.currentTarget) setOpen(null); }}
      onKeyDown={e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }}>
      {open !== null && <figure><img src={photos[open].url} alt={photos[open].label || title} />{photos[open].label && <figcaption>{photos[open].label}</figcaption>}</figure>}
      <button type="button" className="gp-lb-close" aria-label="Close" onClick={() => setOpen(null)}><X size={20} /></button>
      {photos.length > 1 && <><button type="button" className="gp-lb-prev" aria-label="Previous photograph" onClick={() => step(-1)}><ChevronLeft size={22} /></button><button type="button" className="gp-lb-next" aria-label="Next photograph" onClick={() => step(1)}><ChevronRight size={22} /></button></>}
    </dialog>
  </div>;
}
