import type { Product } from '../types/commerce';
import { INFO_PAGES, POLICY_EFFECTIVE_ISO, resolveInfoPageFromPath, STORE_LEGAL_ENTITY } from '../data/legalPages';
import { validateSafeImageUrl } from './sanitize';
import { displayName, artworkAlt, editorial, findBySlug, publicSlug } from '../catalog/editorial';
import { collectionPath, publishedCollections, worksIn } from '../data/collections';
import { ARTICLES, articlePath, JOURNAL } from '../data/journal';
import { seoOverrides } from '../data/applySite';
export const SITE_URL = 'https://bagabay.com';
/**
 * The day the site's own copy (catalogue, collections, about, FAQ) last changed. The sitemap
 * reports it as lastmod for pages with no date of their own, so bump it when that text changes
 * and leave it alone otherwise: a lastmod that moves without a real change teaches Google to ignore it.
 */
export const CONTENT_UPDATED = '2026-12-26';
// Home and /shop share one first render apart from this text, so they carry separate descriptions:
// the same description on both pages is a duplicate signal, and Search Console reports the weaker
// page as "Crawled - currently not indexed".
export const HOME_DESCRIPTION = 'Devotional, Vastu and Indian folk canvas art, gallery-wrapped and ready to hang. See each piece on a wall, pick a size and frame, delivered across India.';
export const SHOP_DESCRIPTION = 'Shop original devotional, Vastu and Indian folk canvas wall art. Gallery-wrapped on 380 GSM canvas, hand-stretched, ready to hang, delivered across India.';
// The visible intro paragraph on /shop, also used in the crawlable first render.
export const SHOP_INTRO = 'Nearly every canvas here is designed in our own studio, and each one is printed to order, so the piece you see is the piece that arrives. Devotional portraits of Shiva, Ganesha, Krishna, Hanuman and the goddesses sit alongside Vastu horse paintings, Madhubani and Pichwai folk work, mandalas and sacred symbols, and modern pieces from ink portraits to koi and forest animals. Each design comes gallery-wrapped on 380 GSM canvas over solid pinewood, hand-stretched and ready to hang, with square sizes from 18×18 to 36×36 inches and rectangular sizes up to 24×36 inches, with a room preview so you can see it on a wall before you order.';
// A product's description is also its search snippet, where only the first sentence or so is
// shown. Keep the full paragraph on the page and in the structured data, and publish a
// complete opening sentence as the meta description.
export function snippet(text: string, limit = 180): string {
  if (text.length <= limit) return text;
  const first = /^.{40,}?[.!?](?=\s|$)/.exec(text);
  if (first && first[0].length <= limit) return first[0];
  return text.slice(0, limit - 1).replace(/[\s,;:]+\S*$/, '') + '…';
}
export const productPath = (product: Pick<Product,'slug'>) => '/products/' + encodeURIComponent(publicSlug(product));
const BRAND = 'Baga Bay';
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
export const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
export function publicImage(src?: string): string | undefined {
  if (!src || !validateSafeImageUrl(src) || /^(slot|svg|data):/.test(src)) return undefined;
  return new URL(src, SITE_URL).href;
}
const crumbs = (...steps: [string, string][]) => ({ '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement: [['Home', '/'], ...steps].map(([name, path], i) => ({ '@type':'ListItem', position:i + 1, name, item:SITE_URL + path })) });
const listOf = (products: Product[]) => ({ '@context':'https://schema.org', '@type':'ItemList', itemListElement: products.map((p,i) => ({ '@type':'ListItem', position:i+1, name:displayName(p), url:SITE_URL + productPath(p) })) });
// Taken from the published shipping policy: no separate charge, dispatch within 2 business days (Sundays excluded), 3 to 10 in transit.
// Made to order: no returns for a change of mind; damage and defects are replaced or refunded (the refund policy page).
const RETURNS = { '@type':'MerchantReturnPolicy', applicableCountry:'IN', returnPolicyCountry:'IN', returnPolicyCategory:'https://schema.org/MerchantReturnNotPermitted', merchantReturnLink:SITE_URL + '/refund-policy' };
const SHIPPING = { '@type':'OfferShippingDetails', shippingRate:{ '@type':'MonetaryAmount', value:0, currency:'INR' }, shippingDestination:{ '@type':'DefinedRegion', addressCountry:'IN' },
  deliveryTime:{ '@type':'ShippingDeliveryTime', businessDays:{ '@type':'OpeningHoursSpecification', dayOfWeek:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day => 'https://schema.org/' + day) }, handlingTime:{ '@type':'QuantitativeValue', minValue:0, maxValue:2, unitCode:'DAY' }, transitTime:{ '@type':'QuantitativeValue', minValue:3, maxValue:10, unitCode:'DAY' } } };

export function pageSeo(pathname: string, products: Product[]) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const active = products.filter(p => p.status === 'active');
  const infoSlug = resolveInfoPageFromPath(path);
  const info = infoSlug ? INFO_PAGES[infoSlug] : undefined;
  // An address made before the descriptive ones still finds its product, and its canonical path below sends it on.
  const product = path.startsWith('/products/') ? findBySlug(active, path.slice('/products/'.length)) : undefined;
  const collection = publishedCollections(active).find(c => collectionPath(c.slug) === path);
  const article = ARTICLES.find(a => articlePath(a.slug) === path);
  const journal = path === JOURNAL.path;
  const admin = path === '/admin' || path.startsWith('/admin/');
  const notFound = !product && !info && !collection && !article && !journal && !['/','/shop'].includes(path) && !admin;
  const canonicalPath = product ? productPath(product) : info?.path ?? path;
  const url = SITE_URL + canonicalPath;
  const written = product && editorial(product);
  const title = seoOverrides[canonicalPath]?.title ?? (product ? written?.seoTitle ?? product.title + ' | ' + BRAND : info ? info.title + ' | ' + BRAND : collection?.seoTitle ?? article?.seoTitle ?? (journal ? JOURNAL.seoTitle : admin ? 'Admin CRM | ' + BRAND : notFound ? 'Page not found | ' + BRAND : path === '/shop' ? 'Canvas Wall Art for Home, Shop All Designs | ' + BRAND : 'Baga Bay | Indian Canvas Wall Art for Beautiful Homes'));
  const description = seoOverrides[canonicalPath]?.description ?? (product ? written?.seoDescription ?? snippet(product.description) : info?.subtitle ?? collection?.seoDescription ?? article?.description ?? (journal ? JOURNAL.description : path === '/shop' ? SHOP_DESCRIPTION : HOME_DESCRIPTION));
  const lead = collection && worksIn(collection, active)[0];
  const image = publicImage(article?.cover ?? (product?.roomMockupUrl || product?.imageUrl || lead?.roomMockupUrl || active[0]?.roomMockupUrl || active[0]?.imageUrl));
  const imageAlt = article?.coverAlt ?? (product ? artworkAlt(product) : lead ? artworkAlt(lead) : 'Canvas wall art from Baga Bay');
  const schema: Record<string,unknown>[] = [];
  const organization = { '@type':'Organization', '@id':SITE_URL + '/#organization', name:BRAND, alternateName:'BagaBay', url:SITE_URL, logo:SITE_URL + '/assets/logo-512.png', email:STORE_LEGAL_ENTITY.supportEmail, sameAs:[STORE_LEGAL_ENTITY.instagramUrl],
    contactPoint:{ '@type':'ContactPoint', contactType:'customer support', email:STORE_LEGAL_ENTITY.supportEmail, areaServed:'IN', availableLanguage:'en' }, hasMerchantReturnPolicy:RETURNS };
  if (product) {
    const variants = Object.values(product.variants);
    schema.push({ '@context': 'https://schema.org', '@type': 'Product', '@id': url + '#product', name: displayName(product), description: product.description, url, image: [product.roomMockupUrl,product.imageUrl,product.studioAngleUrl].map(publicImage).filter(Boolean), productID: product.id, sku: product.id, brand: { '@type':'Brand', name:BRAND }, category: product.category, material: product.paperSpec.split(' · ')[0],
      // One Offer per size. Google's merchant listings read Offer, not AggregateOffer.
      offers: variants.map(v => ({ '@type':'Offer', name:v.label, sku:product.id + '-' + v.size, url, priceCurrency:'INR', price:v.priceInr, availability: 'https://schema.org/' + (v.inStock ? 'InStock' : 'OutOfStock'), itemCondition:'https://schema.org/NewCondition', seller:{ '@id':SITE_URL + '/#organization' }, shippingDetails:SHIPPING, hasMerchantReturnPolicy:RETURNS }))
    });
    schema.push(crumbs(['All canvases', '/shop'], [displayName(product), canonicalPath]));
  } else if (collection) {
    schema.push(crumbs(['All canvases', '/shop'], [collection.name, canonicalPath]), listOf(worksIn(collection, active)));
  } else if (article) {
    schema.push({ '@context':'https://schema.org', '@type':'Article', headline:article.title, description:article.description, image:image ? [image] : undefined, datePublished:article.date, dateModified:article.date, author:{ '@type':'Organization', name:JOURNAL.author, url:SITE_URL + '/about-us' }, publisher:organization, mainEntityOfPage:url });
    schema.push(crumbs([JOURNAL.name, JOURNAL.path], [article.title, canonicalPath]));
  } else if (journal) schema.push(crumbs([JOURNAL.name, JOURNAL.path]));
  else if (path === '/') {
    schema.push({ '@context':'https://schema.org', ...organization }, { '@context':'https://schema.org', '@type':'WebSite', '@id':SITE_URL + '/#website', name:BRAND, alternateName:'BagaBay', url:SITE_URL + '/', publisher:{ '@id':SITE_URL + '/#organization' }, inLanguage:'en-IN' }, listOf(active));
  } else if (path === '/shop') schema.push(crumbs(['All canvases', '/shop']), listOf(active));
  else if (info) schema.push(crumbs([info.navLabel, info.path]));
  return { path, canonicalPath, url, title, description, image, imageAlt, schema, product, collection, article, journal, info, notFound, noindex:admin || notFound };
}
/** Open Graph and Twitter tags, shared by the server and the browser. */
export function socialTags(seo: ReturnType<typeof pageSeo>) {
  return {
    og: { 'og:title':seo.title, 'og:description':seo.description, 'og:url':seo.url, 'og:type':seo.product ? 'product' : seo.article ? 'article' : 'website', 'og:locale':'en_IN', 'og:image':seo.image ?? '', 'og:image:alt':seo.image ? seo.imageAlt : '', 'article:published_time':seo.article?.date ?? '' } as Record<string, string>,
    twitter: { 'twitter:card':'summary_large_image', 'twitter:title':seo.title, 'twitter:description':seo.description, 'twitter:image':seo.image ?? '', 'twitter:image:alt':seo.image ? seo.imageAlt : '' } as Record<string, string>,
  };
}
/** When a product's page last changed: its admin save, or the catalogue copy it was seeded from. */
const productUpdated = (p: Product) => p.updatedAt && p.updatedAt > CONTENT_UPDATED ? p.updatedAt.replace(/\.\d+Z$/, 'Z') : CONTENT_UPDATED;
const latest = (dates: string[]) => dates.reduce((a, b) => (b > a ? b : a), CONTENT_UPDATED);
/** Every indexable page once, at its canonical address, with the date its content last changed and its pictures. */
export function sitemapEntries(products: Product[]) {
  const active = products.filter(p => p.status === 'active');
  const images = (...srcs: (string | undefined)[]) => [...new Set(srcs.map(publicImage).filter((s): s is string => Boolean(s)))];
  const all = latest(active.map(productUpdated));
  return [
    { path: '/', lastmod: all, images: [] as string[] },
    { path: '/shop', lastmod: all, images: [] },
    ...publishedCollections(active).map(c => ({ path: collectionPath(c.slug), lastmod: latest(worksIn(c, active).map(productUpdated)), images: [] })),
    ...active.map(p => ({ path: productPath(p), lastmod: productUpdated(p), images: images(p.roomMockupUrl, p.imageUrl, p.studioAngleUrl, p.roomMockup2Url, p.studioCloseupUrl) })),
    { path: JOURNAL.path, lastmod: latest(ARTICLES.map(a => a.date)), images: [] },
    ...ARTICLES.map(a => ({ path: articlePath(a.slug), lastmod: a.date, images: images(a.cover) })),
    ...Object.values(INFO_PAGES).map(p => ({ path: p.path, lastmod: p.effectiveDate ? POLICY_EFFECTIVE_ISO : CONTENT_UPDATED, images: [] })),
  ].filter((entry, i, list) => list.findIndex(other => other.path === entry.path) === i);
}
export function buildSitemap(products: Product[]) {
  const url = (e: ReturnType<typeof sitemapEntries>[number]) => '  <url>\n    <loc>' + escapeHtml(SITE_URL + e.path) + '</loc>\n    <lastmod>' + e.lastmod + '</lastmod>\n'
    + e.images.map(src => '    <image:image><image:loc>' + escapeHtml(src) + '</image:loc></image:image>\n').join('') + '  </url>';
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + sitemapEntries(products).map(url).join('\n') + '\n</urlset>\n';
}
/** /llms.txt: a plain map of the site for AI assistants, built from the same catalogue as the pages. */
export function buildLlmsTxt(products: Product[]) {
  const active = products.filter(p => p.status === 'active');
  const price = (p: Product) => { const all = Object.values(p.variants).map(v => v.priceInr); return 'from ₹' + Math.min(...all).toLocaleString('en-IN'); };
  const item = (name: string, path: string, note?: string) => '- [' + name + '](' + SITE_URL + path + ')' + (note ? ': ' + note : '');
  return ['# ' + BRAND, '',
    '> ' + HOME_DESCRIPTION, '',
    'Baga Bay designs devotional, Vastu, Indian folk and modern canvas art in its own studio and prints each piece to order on 380 GSM canvas, hand-stretched over pinewood and ready to hang. Prices are in Indian rupees and include delivery within India. Orders are paid online; there are no returns for a change of mind, and damaged or defective canvases are replaced or refunded.', '',
    '## Shop', item('All canvases', '/shop', 'every design, size and price'), ...publishedCollections(active).map(c => item(c.name, collectionPath(c.slug), c.seoDescription)), '',
    '## Canvases', ...active.map(p => item(displayName(p), productPath(p), price(p))), '',
    '## Journal', item(JOURNAL.name, JOURNAL.path, JOURNAL.description), ...ARTICLES.map(a => item(a.title, articlePath(a.slug), a.description)), '',
    '## Help and policies', ...Object.values(INFO_PAGES).map(p => item(p.title, p.path, p.subtitle)), '',
    '## Contact', '- Email: ' + STORE_LEGAL_ENTITY.supportEmail, '- Instagram: ' + STORE_LEGAL_ENTITY.instagramUrl, ''].join('\n');
}
export function updatePageSeo(path: string, products: Product[]) {
  const seo = pageSeo(path, products);
  document.title = seo.title;
  const meta = (selector: string, attrs: Record<string,string>) => {
    let node = document.head.querySelector(selector);
    if (!node) { node = document.createElement(selector.startsWith('link') ? 'link' : 'meta'); document.head.append(node); }
    Object.entries(attrs).forEach(([key,value]) => node!.setAttribute(key,value));
  };
  meta('meta[name="description"]',{ name:'description',content:seo.description });
  meta('link[rel="canonical"]',{ rel:'canonical',href:seo.url });
  meta('meta[name="robots"]',{ name:'robots',content:seo.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large' });
  const social = socialTags(seo);
  for (const [kind, tags] of [['property', social.og], ['name', social.twitter]] as const) for (const [key, content] of Object.entries(tags)) {
    const selector = 'meta[' + kind + '="' + key + '"]';
    if (content) meta(selector, { [kind]:key, content }); else document.head.querySelector(selector)?.remove();
  }
  document.getElementById('bb-structured-data')?.remove();
  if (seo.schema.length) { const node = document.createElement('script'); node.id='bb-structured-data'; node.type='application/ld+json'; node.textContent=scriptJson(seo.schema); document.head.append(node); }
}
