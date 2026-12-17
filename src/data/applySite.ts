import { COLLECTIONS } from './collections';
import { FAQ_ITEMS, INFO_PAGES, STORE_LEGAL_ENTITY, type InfoPageSlug } from './legalPages';
import type { SiteSettings } from './site';

/*
 * The written content (collections, policy and info pages, FAQ, contact details) stays the default. Changes saved in
 * admin are laid over it here, in place, so every page and the server's first render read the same edited text.
 * Each call starts again from the written copy, so removing a change in admin brings the original back.
 */
const pristine = {
  collections: structuredClone(COLLECTIONS),
  pages: structuredClone(INFO_PAGES),
  faqs: structuredClone(FAQ_ITEMS),
  legal: { ...STORE_LEGAL_ENTITY },
};
/** Page title and description set in admin, by canonical address. Read by pageSeo. */
export const seoOverrides: Record<string, { title?: string; description?: string }> = {};

export function applySiteContent(site: SiteSettings) {
  COLLECTIONS.splice(0, COLLECTIONS.length, ...pristine.collections.filter(c => !site.collections[c.slug]?.hidden).map(c => {
    const change = site.collections[c.slug], copy = structuredClone(c);
    if (!change) return copy;
    return { ...copy, ...(change.name && { name: change.name, h1: change.name }), ...(change.intro && { intro: change.intro }), ...(change.works && { works: change.works }),
      ...(change.seoTitle && { seoTitle: change.seoTitle }), ...(change.seoDescription && { seoDescription: change.seoDescription }) };
  }));
  for (const slug of Object.keys(pristine.pages) as InfoPageSlug[]) {
    const change = site.pages[slug], page = INFO_PAGES[slug];
    Object.assign(page, structuredClone(pristine.pages[slug]));
    if (change?.title) page.title = change.title;
    if (change?.subtitle) page.subtitle = change.subtitle;
    if (change?.sections) page.sections = change.sections;
  }
  FAQ_ITEMS.splice(0, FAQ_ITEMS.length, ...(site.faqs ? site.faqs.map((f, i) => ({ id: 'faq-' + (i + 1), category: 'Orders & Refunds' as const, ...f })) : structuredClone(pristine.faqs)));
  Object.assign(STORE_LEGAL_ENTITY, pristine.legal, { supportEmail: site.contact.email, grievanceEmail: site.contact.email, instagramUrl: site.contact.instagram, instagramHandle: '@' + site.contact.instagram.replace(/\/$/, '').split('/').pop(), supportHours: site.contact.hours });
  for (const key of Object.keys(seoOverrides)) delete seoOverrides[key];
  Object.assign(seoOverrides, site.seo);
}
