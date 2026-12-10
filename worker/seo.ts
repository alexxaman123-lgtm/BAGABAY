import type { Product } from '../src/types/commerce';
import { FAQ_ITEMS, INFO_PAGES } from '../src/data/legalPages';
import { escapeHtml as e, pageSeo, productPath, scriptJson, SHOP_INTRO } from '../src/utils/seo';

// The initial HTML carries crawlable content and metadata. React replaces the
// first render once its bundle loads, using the same active catalog snapshot.
export function renderSeoHtml(template: string, pathname: string, products: Product[]) {
  const seo = pageSeo(pathname,products);
  const active = products.filter(p => p.status === 'active');
  const links = active.map(p => '<li><a href="' + productPath(p) + '">' + e(p.title) + '</a></li>').join('');
  let body = '';
  if (seo.product) {
    const p=seo.product;
    body='<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop">All canvases</a></nav><h1>' + e(p.title) + '</h1><p>' + e(p.subtitle) + '</p><img src="' + e(p.imageUrl) + '" alt="' + e(p.title) + '" width="500" style="max-width:100%;height:auto"><p>' + e(p.description) + '</p><p>' + e(p.paperSpec) + '</p><ul>' + Object.values(p.variants).map(v => '<li>' + e(v.label) + ' — ₹' + v.priceInr + ' — ' + (v.inStock ? 'In stock' : 'Out of stock') + '</li>').join('') + '</ul><h2>Explore more canvases</h2><ul>' + links + '</ul>';
  } else if (seo.info) {
    const p=seo.info;
    body='<h1>' + e(p.title) + '</h1><p>' + e(p.subtitle) + '</p>' + (p.effectiveDate ? '<p>Effective date: ' + e(p.effectiveDate) + '</p>' : '') + '<ul>' + p.summaryPoints.map(x => '<li>' + e(x) + '</li>').join('') + '</ul>' + p.sections.map(s => '<section><h2>' + e(s.heading) + '</h2>' + s.paragraphs.map(x => '<p>' + e(x) + '</p>').join('') + (s.bullets ? '<ul>' + s.bullets.map(x => '<li>' + e(x) + '</li>').join('') + '</ul>' : '') + '</section>').join('');
  } else if (!seo.noindex) body='<h1>' + (seo.path === '/shop' ? 'Original canvas wall art' : 'Sacred art. Beautiful spaces.') + '</h1><p>' + e(seo.path === '/shop' ? SHOP_INTRO : seo.description) + '</p><ul>' + links + '</ul>';
  else if (seo.notFound) body='<h1>Page not found</h1><p>This artwork or page is no longer available.</p><a href="/shop">Explore all canvases</a>';
  if (seo.info?.slug === 'faq') body += FAQ_ITEMS.map(faq => '<section><h2>' + e(faq.question) + '</h2><p>' + e(faq.answer) + '</p></section>').join('');
  const tags=[
    '<title>' + e(seo.title) + '</title>',
    '<meta name="description" content="' + e(seo.description) + '">',
    '<link rel="canonical" href="' + e(seo.url) + '">',
    '<meta name="robots" content="' + (seo.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large') + '">',
    '<meta property="og:site_name" content="BagaBay">',
    ...Object.entries({'og:title':seo.title,'og:description':seo.description,'og:url':seo.url,'og:type':seo.product ? 'product':'website',...(seo.image ? {'og:image':seo.image} : {})}).map(([name,value]) => '<meta property="' + name + '" content="' + e(value) + '">'),
    ...Object.entries({'twitter:title':seo.title,'twitter:description':seo.description,'twitter:card':'summary_large_image',...(seo.image ? {'twitter:image':seo.image} : {})}).map(([name,value]) => '<meta name="' + name + '" content="' + e(value) + '">'),
    '<script id="bb-structured-data" type="application/ld+json">' + scriptJson(seo.schema) + '</script>'
  ].join('');
  const clean=template.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<meta\b[^>]*(?:name\s*=\s*["'](?:description|robots|twitter:[^"']+)["']|property\s*=\s*["']og:[^"']+["'])[^>]*>/gi,'').replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
  return { status:seo.notFound ? 404:200, html:clean.replace('</head>',() => tags + '</head>').replace('<div id="root"></div>',() => '<div id="root">' + (body ? '<main class="seo-first-render"><a href="/">BagaBay</a>' + body + '<footer>' + Object.values(INFO_PAGES).map(p => '<a href="' + p.path + '">' + e(p.navLabel) + '</a>').join(' · ') + '</footer></main>' : '') + '</div><script id="bb-catalog" type="application/json">' + scriptJson(active) + '</script>') };
}
