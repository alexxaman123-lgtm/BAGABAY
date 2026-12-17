import { useSyncExternalStore } from 'react';
import type { Product } from '../types/commerce';
import { parseOption } from '../catalog/pricing';
import { DEFAULT_SITE, normaliseSite, type SiteSettings } from './site';
import { applySiteContent } from './applySite';

/** A listed offer as the store may show it. Hidden codes and minimum prices never leave the server. */
export interface PublicOffer { code: string; title: string; kind: 'percent' | 'fixed'; value: number; frames: string[]; sizes: string[]; productIds: string[]; minSpendInr: number; allItemsAboveInr: number | null }
export interface PublicSite extends SiteSettings { offers: PublicOffer[] }

const fromPage = (): PublicSite => {
  try {
    const raw = document.getElementById('bb-site')?.textContent;
    if (raw) { const data = JSON.parse(raw) as { site?: unknown; offers?: PublicOffer[] }; return { ...normaliseSite(data.site), offers: Array.isArray(data.offers) ? data.offers : [] }; }
  } catch { /* fall through to the defaults */ }
  return { ...DEFAULT_SITE, offers: [] };
};

let current: PublicSite | null = null;
const listeners = new Set<() => void>();
let asked = false;
/** The site settings: the copy sent with the page first, then a fresh copy from the server, so admin changes show without a deploy. */
function read(): PublicSite {
  if (!current) { current = typeof document === 'undefined' ? { ...DEFAULT_SITE, offers: [] } : fromPage(); applySiteContent(current); }
  if (!asked && typeof window !== 'undefined') {
    asked = true;
    fetch('/api/site').then(r => r.ok ? r.json() : null).then((data: { site?: unknown; offers?: PublicOffer[] } | null) => {
      if (!data?.site) return;
      current = { ...normaliseSite(data.site), offers: Array.isArray(data.offers) ? data.offers : [] };
      applySiteContent(current);
      listeners.forEach(listener => listener());
    }).catch(() => {});
  }
  return current;
}
export const currentSite = read;
export function useSite(): PublicSite {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, read, read);
}

/** The best listed offer that covers this option on its own, ignoring bag totals. For a hint on the product page. */
export function offerFor(offers: PublicOffer[], product: Product, key: string): PublicOffer | null {
  const { size, frame } = parseOption(key);
  const fits = offers.filter(o => o.minSpendInr <= (product.variants[key]?.priceInr ?? 0)
    && ((!o.frames.length || o.frames.includes(frame)) && (!o.sizes.length || o.sizes.includes(size)) && (!o.productIds.length || o.productIds.includes(product.id))
      || (o.allItemsAboveInr !== null && (product.variants[key]?.priceInr ?? 0) >= o.allItemsAboveInr)));
  const worth = (o: PublicOffer) => o.kind === 'percent' ? (product.variants[key]?.priceInr ?? 0) * o.value / 100 : o.value;
  return fits.sort((a, b) => worth(b) - worth(a))[0] ?? null;
}
