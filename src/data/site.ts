import { DEFAULT_SHIPPING, type ShippingRules } from '../utils/commerceRules';

/** Everything about the storefront that the owner edits in admin. Stored in the database; these are the defaults. */
export interface SiteSettings {
  /** The moving offer bar at the top of every page. */
  announcement: { active: boolean; messages: string[] };
  /** The home page's opening words. */
  hero: { line1: string; line2: string; subline: string; primaryCta: string; secondaryCta: string };
  /** Titles of the home page sections, and whether each is shown. */
  home: { bestsellersTitle: string; showRails: boolean; showRoom: boolean; showReviews: boolean; rails: Record<string, string> };
  /** Main menu, in order. */
  navigation: { label: string; path: string }[];
  contact: { email: string; phone: string; whatsapp: string; instagram: string; hours: string };
  footer: { note: string };
  shipping: ShippingRules;
  /** Page title and description per address, in place of the written ones. */
  seo: Record<string, { title?: string; description?: string }>;
  /** Replaces the written FAQ when set. */
  faqs: { question: string; answer: string }[] | null;
  /** Replaces the text of a policy or info page when set, by its slug. */
  pages: Record<string, { title?: string; subtitle?: string; sections?: { heading: string; paragraphs: string[]; bullets?: string[] }[] }>;
  /** Changes to a themed collection page, by its slug. */
  collections: Record<string, { name?: string; intro?: string; works?: string[]; hidden?: boolean; seoTitle?: string; seoDescription?: string }>;
  /** Product ids in the order the shop lists them. Products not listed follow, in catalogue order. */
  productOrder: string[];
}

/** The offer bar line for the discount that is part of the prices. */
export const PRICE_MESSAGE = 'Up to 20% off every canvas, no code needed';
export const DEFAULT_SITE: SiteSettings = {
  announcement: { active: true, messages: ['Delivery included on every order', PRICE_MESSAGE, 'Ready-to-hang gallery-wrapped canvases', 'Box and floater frames in black, gold or white'] },
  hero: { line1: 'Sacred art.', line2: 'Beautiful spaces.', subline: 'Vastu-inspired canvas art, ready to hang on your wall.', primaryCta: 'Shop bestsellers', secondaryCta: 'View all art' },
  home: { bestsellersTitle: 'Best sellers', showRails: true, showRoom: true, showReviews: true, rails: {} },
  navigation: [],
  contact: { email: 'hello@bagabay.com', phone: '', whatsapp: '', instagram: 'https://instagram.com/bagabay.in', hours: 'Monday to Saturday, 10:00 AM – 7:00 PM IST' },
  footer: { note: '' },
  shipping: DEFAULT_SHIPPING,
  seo: {},
  faqs: null,
  pages: {},
  collections: {},
  productOrder: [],
};

const text = (value: unknown, fallback: string, max = 300) => typeof value === 'string' ? value.trim().replace(/\bhello@bagabay\.in\b/gi, 'hello@bagabay.com').slice(0, max) : fallback;
const flag = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback;
const amount = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1e6 ? Math.round(value) : fallback;
const path = (value: unknown) => typeof value === 'string' && /^\/[a-z0-9\-/?=&_.]*$/i.test(value.trim()) ? value.trim().slice(0, 120) : '';
const strings = (value: unknown, max: number, each = 300) => Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).map(x => text(x, '', each)).slice(0, max) : [];
const record = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

/** Fills a stored or submitted copy from the defaults and drops anything malformed. Text is kept as plain text. */
export function normaliseSite(input: unknown): SiteSettings {
  const raw = record(input), d = DEFAULT_SITE;
  const a = record(raw.announcement), h = record(raw.hero), home = record(raw.home), c = record(raw.contact), f = record(raw.footer), s = record(raw.shipping);
  const seo: SiteSettings['seo'] = {};
  for (const [key, value] of Object.entries(record(raw.seo))) { const v = record(value), p = path(key); if (!p) continue; const title = text(v.title, '', 70), description = text(v.description, '', 170); if (title || description) seo[p.toLowerCase()] = { ...(title && { title }), ...(description && { description }) }; }
  const pages: SiteSettings['pages'] = {};
  for (const [slug, value] of Object.entries(record(raw.pages))) {
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) continue;
    const v = record(value), sections = Array.isArray(v.sections) ? v.sections.map(record).map(x => ({ heading: text(x.heading, '', 120), paragraphs: strings(x.paragraphs, 30, 2000), ...(Array.isArray(x.bullets) && { bullets: strings(x.bullets, 30, 500) }) })).filter(x => x.heading || x.paragraphs.length).slice(0, 40) : undefined;
    pages[slug] = { ...(typeof v.title === 'string' && v.title.trim() && { title: text(v.title, '', 120) }), ...(typeof v.subtitle === 'string' && v.subtitle.trim() && { subtitle: text(v.subtitle, '', 300) }), ...(sections && { sections }) };
  }
  const collections: SiteSettings['collections'] = {};
  for (const [slug, value] of Object.entries(record(raw.collections))) {
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) continue;
    const v = record(value), out: SiteSettings['collections'][string] = {};
    for (const key of ['name', 'intro', 'seoTitle', 'seoDescription'] as const) if (typeof v[key] === 'string' && (v[key] as string).trim()) out[key] = text(v[key], '', key === 'intro' ? 1500 : 170);
    if (Array.isArray(v.works)) out.works = strings(v.works, 100, 80);
    if (v.hidden === true) out.hidden = true;
    collections[slug] = out;
  }
  const rails: Record<string, string> = {};
  for (const [key, value] of Object.entries(record(home.rails))) if (/^[a-z-]{1,30}$/.test(key) && typeof value === 'string' && value.trim()) rails[key] = value.trim().slice(0, 40);
  return {
    announcement: { active: flag(a.active, d.announcement.active), messages: Array.isArray(a.messages) ? strings(a.messages, 8, 90) : d.announcement.messages },
    hero: { line1: text(h.line1, d.hero.line1, 40) || d.hero.line1, line2: text(h.line2, d.hero.line2, 40), subline: text(h.subline, d.hero.subline, 160), primaryCta: text(h.primaryCta, d.hero.primaryCta, 30) || d.hero.primaryCta, secondaryCta: text(h.secondaryCta, d.hero.secondaryCta, 30) || d.hero.secondaryCta },
    home: { bestsellersTitle: text(home.bestsellersTitle, d.home.bestsellersTitle, 40) || d.home.bestsellersTitle, showRails: flag(home.showRails, true), showRoom: flag(home.showRoom, true), showReviews: flag(home.showReviews, true), rails },
    navigation: Array.isArray(raw.navigation) ? raw.navigation.map(record).map(x => ({ label: text(x.label, '', 30), path: path(x.path) })).filter(x => x.label && x.path).slice(0, 10) : d.navigation,
    contact: { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text(c.email, '')) ? text(c.email, '', 120) : d.contact.email, phone: text(c.phone, '', 20).replace(/[^0-9+ ]/g, ''), whatsapp: text(c.whatsapp, '', 20).replace(/[^0-9+]/g, ''), instagram: /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9_.]+\/?$/.test(text(c.instagram, '')) ? text(c.instagram, '') : d.contact.instagram, hours: text(c.hours, d.contact.hours, 120) },
    footer: { note: text(f.note, '', 300) },
    shipping: { chargeInr: amount(s.chargeInr, d.shipping.chargeInr), freeAboveInr: amount(s.freeAboveInr, d.shipping.freeAboveInr) },
    seo, faqs: Array.isArray(raw.faqs) ? raw.faqs.map(record).map(x => ({ question: text(x.question, '', 200), answer: text(x.answer, '', 2000) })).filter(x => x.question && x.answer).slice(0, 60) : null,
    pages, collections, productOrder: strings(raw.productOrder, 500, 80),
  };
}
