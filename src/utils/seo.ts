import type { Product } from '../types/commerce';
import { INFO_PAGES, resolveInfoPageFromPath } from '../data/legalPages';
import { validateSafeImageUrl } from './sanitize';
export const SITE_URL = 'https://bagabay.com';
// Home and /shop share one first render apart from this text, so they carry separate descriptions:
// the same description on both pages is a duplicate signal, and Search Console reports the weaker
// page as "Crawled - currently not indexed".
export const HOME_DESCRIPTION = 'Original devotional, Vastu and Indian folk canvas art. Explore gallery-wrapped stretched canvases, beautiful room previews and size-specific frame options, delivered ready to hang across India.';
export const SHOP_DESCRIPTION = 'Shop original devotional, Vastu and Indian folk canvas wall art. Gallery-wrapped on 380 GSM canvas, hand-stretched, ready to hang, delivered across India.';
// The visible intro paragraph on /shop, also used in the crawlable first render.
export const SHOP_INTRO = 'Every canvas here is designed in our own studio and printed to order, so the piece you see is the piece that arrives. Devotional portraits of Shiva, Ganesha, Krishna and the goddesses sit alongside Vastu horse paintings, Madhubani and Pichwai folk work, and a few modern pieces for rooms that want something quieter. Each design comes gallery-wrapped on 380 GSM canvas over solid pinewood, hand-stretched and ready to hang, with square sizes from 18×18 to 36×36 inches and rectangular sizes up to 24×36 inches, with a room preview so you can see it on a wall before you order.';
// A product's description is also its search snippet, where only the first sentence or so is
// shown. Keep the full paragraph on the page and in the structured data, and publish a
// complete opening sentence as the meta description.
export function snippet(text: string, limit = 180): string {
  if (text.length <= limit) return text;
  const first = /^.{40,}?[.!?](?=\s|$)/.exec(text);
  if (first && first[0].length <= limit) return first[0];
  return text.slice(0, limit - 1).replace(/[\s,;:]+\S*$/, '') + '…';
}
export const productPath = (product: Pick<Product,'slug'>) => '/products/' + encodeURIComponent(product.slug);
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
export const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
export function publicImage(src?: string): string | undefined {
  if (!src || !validateSafeImageUrl(src) || /^(slot|svg|data):/.test(src)) return undefined;
  return new URL(src, SITE_URL).href;
}
export function pageSeo(pathname: string, products: Product[]) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const active = products.filter(p => p.status === 'active');
  const infoSlug = resolveInfoPageFromPath(path);
  const info = infoSlug ? INFO_PAGES[infoSlug] : undefined;
  const product = active.find(p => productPath(p) === path);
  const admin = path === '/admin' || path.startsWith('/admin/');
  const notFound = !product && !info && !['/','/shop'].includes(path) && !admin;
  const canonicalPath = product ? productPath(product) : info?.path ?? path;
  const url = SITE_URL + canonicalPath;
  const title = product ? product.title + ' | BagaBay' : info ? info.title + ' | BagaBay' : admin ? 'Admin CRM | BagaBay' : notFound ? 'Page not found | BagaBay' : path === '/shop' ? 'Shop Original Canvas Wall Art | BagaBay' : 'BagaBay | Sacred Art. Beautiful Spaces.';
  const description = product ? snippet(product.description) : info?.subtitle ?? (path === '/shop' ? SHOP_DESCRIPTION : HOME_DESCRIPTION);
  const image = publicImage(product?.roomMockupUrl || product?.imageUrl || active[0]?.roomMockupUrl || active[0]?.imageUrl);
  const schema: Record<string,unknown>[] = [];
  if (product) {
    const variants = Object.values(product.variants);
    schema.push({ '@context': 'https://schema.org', '@type': 'Product', '@id': url + '#product', name: product.title, description: product.description, url, image: [product.imageUrl,product.studioAngleUrl,product.roomMockupUrl].map(publicImage).filter(Boolean), productID: product.id, brand: { '@type':'Brand', name:'BagaBay' }, category: product.category,
      offers: { '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: Math.min(...variants.map(v => v.priceInr)), highPrice: Math.max(...variants.map(v => v.priceInr)), offerCount: variants.length, offers: variants.map(v => ({ '@type':'Offer', name:v.label, url, priceCurrency:'INR', price:v.priceInr, availability: 'https://schema.org/' + (v.inStock ? 'InStock' : 'OutOfStock'), itemCondition:'https://schema.org/NewCondition' })) }
    });
    schema.push({ '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement: [
      { '@type':'ListItem', position:1, name:'Home', item:SITE_URL + '/' },
      { '@type':'ListItem', position:2, name:'All canvases', item:SITE_URL + '/shop' },
      { '@type':'ListItem', position:3, name:product.title, item:url },
    ]});
  } else if (path === '/' || path === '/shop') {
    schema.push({ '@context':'https://schema.org', '@type':'Organization', name:'BagaBay', url:SITE_URL, email:'hello@bagabay.in', sameAs:['https://instagram.com/bagabay.in'] });
    schema.push({ '@context':'https://schema.org', '@type':'ItemList', itemListElement: active.map((p,i) => ({ '@type':'ListItem', position:i+1, name:p.title, url:SITE_URL + productPath(p) })) });
  }
  return { path, canonicalPath, url, title, description, image, schema, product, info, notFound, noindex:admin || notFound };
}
export function buildSitemap(products: Product[]) {
  const paths = ['/', '/shop', ...Object.values(INFO_PAGES).map(p => p.path), ...products.filter(p => p.status === 'active').map(productPath)];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + [...new Set(paths)].map(path => '  <url><loc>' + escapeHtml(SITE_URL + path) + '</loc></url>').join('\n') + '\n</urlset>\n';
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
  for (const [property,content] of Object.entries({ 'og:title':seo.title, 'og:description':seo.description, 'og:url':seo.url, 'og:type':seo.product ? 'product' : 'website', 'og:image':seo.image || '' })) meta('meta[property="' + property + '"]',{property,content});
  for (const [name,content] of Object.entries({ 'twitter:title':seo.title, 'twitter:description':seo.description, 'twitter:image':seo.image || '' })) meta('meta[name="' + name + '"]',{name,content});
  document.getElementById('bb-structured-data')?.remove();
  if (seo.schema.length) { const node = document.createElement('script'); node.id='bb-structured-data'; node.type='application/ld+json'; node.textContent=scriptJson(seo.schema); document.head.append(node); }
}
