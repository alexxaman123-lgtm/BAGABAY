import { publicCatalog } from '../server/publicData';
import type { Product } from '../src/types/commerce';
import { artworkAlt, displayName } from '../src/catalog/editorial';
import { collectionPath, collectionsWith, publishedCollections, worksIn } from '../src/data/collections';
import { ARTICLES, articlePath, findArticle, JOURNAL } from '../src/data/journal';
import { ARTICLE_TEXT, type Block } from '../src/data/journalArticles';
import { FAQ_ITEMS, INFO_PAGES } from '../src/data/legalPages';
import { roomImage, slidesFor } from '../src/gallery/rooms';
import { escapeHtml as e, pageSeo, productPath, scriptJson, SHOP_INTRO, socialTags } from '../src/utils/seo';

const link = (path: string, text: string) => '<a href="' + e(path) + '">' + e(text) + '</a>';
const list = (items: string[]) => '<ul>' + items.map(item => '<li>' + item + '</li>').join('') + '</ul>';
const crumbs = (...steps: [string, string][]) => '<nav aria-label="Breadcrumb">' + [['/', 'Home'], ...steps].map(([path, name]) => link(path, name)).join(' / ') + '</nav>';
const works = (products: Product[]) => list(products.map(p => link(productPath(p), displayName(p)) + ' ' + e(artworkAlt(p))));
const articles = (slugs: string[]) => list(slugs.map(slug => findArticle(slug)!).map(a => link(articlePath(a.slug), a.title)));
/** Same [text](/address) links as the page itself. */
const linked = (text: string) => e(text).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, name: string, href: string) => '<a href="' + href + '">' + name + '</a>');
/** The room the page opens on, drawn where the gallery will draw it, so the first view is complete before any script runs. */
const roomPicture = (p: Product) => { const id = slidesFor(p.category)[0].id; return '<picture class="seo-room"><source type="image/avif" srcset="' + roomImage(id, 'avif') + '"><img src="' + roomImage(id, 'webp') + '" alt="" fetchpriority="high"></picture>'; };
const block = (b: Block): string => typeof b === 'string' ? '<p>' + linked(b) + '</p>' : 'h' in b ? '<h2>' + e(b.h) + '</h2>' : 'ul' in b ? list(b.ul.map(linked)) : 'ol' in b ? '<ol>' + b.ol.map(x => '<li>' + linked(x) + '</li>').join('') + '</ol>'
  : '<table><thead><tr>' + b.table.head.map(x => '<th scope="col">' + e(x) + '</th>').join('') + '</tr></thead><tbody>' + b.table.rows.map(row => '<tr>' + row.map(x => '<td>' + linked(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';

// The initial HTML carries crawlable content and metadata. React replaces the
// first render once its bundle loads, using the same active catalog snapshot.
export function renderSeoHtml(template: string, pathname: string, products: Product[], shared?: { site: unknown; offers: unknown }) {
  const seo = pageSeo(pathname,products);
  const active = products.filter(p => p.status === 'active');
  const collections = list(publishedCollections(active).map(c => link(collectionPath(c.slug), c.name)));
  let body = '';
  if (seo.product) {
    const p=seo.product, others=active.filter(x => x !== p && x.category === p.category);
    body=roomPicture(p) + crumbs(['/shop', 'All canvases']) + '<h1>' + e(displayName(p)) + '</h1><p>' + e(p.subtitle) + '</p><img src="' + e(p.imageUrl) + '" alt="' + e(artworkAlt(p)) + '" width="500" style="max-width:100%;height:auto">' + list(Object.values(p.variants).map(v => e(v.label) + ', ₹' + v.priceInr + ', ' + (v.inStock ? 'in stock' : 'out of stock'))) + '<p>' + e(p.description) + '</p><p>' + e(p.paperSpec) + '</p><h2>More canvases</h2>' + works(others.length ? others : active) + '<h2>Collections</h2>' + list(collectionsWith(p).map(c => link(collectionPath(c.slug), c.name)));
  } else if (seo.collection) {
    const c=seo.collection;
    body=crumbs(['/shop', 'All canvases']) + '<h1>' + e(c.h1) + '</h1><p>' + e(c.intro) + '</p>' + works(worksIn(c, active)) + c.sections.map(s => '<section><h2>' + e(s.heading) + '</h2>' + s.paragraphs.map(x => '<p>' + e(x) + '</p>').join('') + '</section>').join('') + '<h2>Questions</h2>' + c.questions.map(q => '<h3>' + e(q.question) + '</h3><p>' + e(q.answer) + '</p>').join('') + '<h2>From the Journal</h2>' + articles(c.journal) + '<h2>Collections</h2>' + collections;
  } else if (seo.article) {
    const a=seo.article, text=ARTICLE_TEXT[a.slug], shown=a.works.map(slug => active.find(p => p.slug === slug)).filter((p): p is Product => Boolean(p));
    body=crumbs([JOURNAL.path, 'Journal']) + '<article><h1>' + e(a.title) + '</h1><p>' + e(a.description) + '</p><p>' + JOURNAL.author + ', <time datetime="' + a.date + '">' + a.date + '</time></p><img class="cover" src="' + a.cover + '" srcset="' + a.cover.replace('.webp','-sm.webp') + ' 720w, ' + a.cover + ' 1200w" sizes="(max-width: 1360px) 94vw, 1360px" alt="' + e(a.coverAlt) + '" fetchpriority="high">' + text.blocks.map(block).join('') + '<h2>Sources</h2>' + list(text.sources.map(s => '<a href="' + e(s.url) + '">' + e(s.name) + '</a>')) + '</article><h2>Canvases to go with this</h2>' + works(shown) + '<h2>Read next</h2>' + articles(a.related);
  } else if (seo.journal) body=crumbs() + '<h1>' + JOURNAL.name + '</h1><p>' + e(JOURNAL.description) + '</p>' + ARTICLES.map(a => '<h2>' + link(articlePath(a.slug), a.title) + '</h2><p>' + e(a.description) + '</p>').join('');
  else if (seo.info) {
    const p=seo.info;
    body=crumbs() + '<h1>' + e(p.title) + '</h1><p>' + e(p.subtitle) + '</p>' + (p.effectiveDate ? '<p>Effective date: ' + e(p.effectiveDate) + '</p>' : '') + list(p.summaryPoints.map(e)) + p.sections.map(s => '<section><h2>' + e(s.heading) + '</h2>' + s.paragraphs.map(x => '<p>' + e(x) + '</p>').join('') + (s.bullets ? list(s.bullets.map(e)) : '') + '</section>').join('');
  } else if (!seo.noindex) body='<h1>' + (seo.path === '/shop' ? 'All canvases' : 'Sacred art. Beautiful spaces.') + '</h1><p>' + e(seo.path === '/shop' ? SHOP_INTRO : seo.description) + '</p>' + works(active) + '<h2>Collections</h2>' + collections + (seo.path === '/' ? '<h2>' + JOURNAL.name + '</h2>' + articles(ARTICLES.map(a => a.slug)) : '');
  else if (seo.notFound) body='<h1>This wall is empty</h1><p>The page you were looking for has moved or is no longer here.</p><a href="/shop">See all canvases</a>';
  if (seo.info?.slug === 'faq') body += FAQ_ITEMS.map(faq => '<section><h2>' + e(faq.question) + '</h2><p>' + e(faq.answer) + '</p></section>').join('');
  const social=socialTags(seo);
  const tags=[
    '<title>' + e(seo.title) + '</title>',
    '<meta name="description" content="' + e(seo.description) + '">',
    '<link rel="canonical" href="' + e(seo.url) + '">',
    '<meta name="robots" content="' + (seo.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large') + '">',
    '<meta property="og:site_name" content="Baga Bay">',
    ...Object.entries(social.og).filter(([,value]) => value).map(([name,value]) => '<meta property="' + name + '" content="' + e(value) + '">'),
    ...Object.entries(social.twitter).filter(([,value]) => value).map(([name,value]) => '<meta name="' + name + '" content="' + e(value) + '">'),
    // The first picture on the page, so it does not have to wait for the scripts.
    ...(seo.product ? ['<link rel="preload" as="image" type="image/avif" fetchpriority="high" href="' + roomImage(slidesFor(seo.product.category)[0].id, 'avif') + '">', '<link rel="preload" as="image" fetchpriority="high" href="' + e(seo.product.imageUrl) + '">'] : seo.article ? ['<link rel="preload" as="image" fetchpriority="high" imagesrcset="' + seo.article.cover.replace('.webp','-sm.webp') + ' 720w, ' + seo.article.cover + ' 1200w" imagesizes="(max-width: 1360px) 94vw, 1360px">'] : []),
    '<script id="bb-structured-data" type="application/ld+json">' + scriptJson(seo.schema) + '</script>'
  ].join('');
  const clean=(seo.path === '/' ? template : template.replace(/<link\b[^>]*href="\/assets\/intro\/[^>]*>/g,'')).replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<meta\b[^>]*(?:name\s*=\s*["'](?:description|robots|twitter:[^"']+)["']|property\s*=\s*["']og:[^"']+["'])[^>]*>/gi,'').replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
  return { status:seo.notFound ? 404:200, html:clean.replace('</head>',() => tags + '</head>').replace('<div id="root"></div>',() => '<div id="root">' + (body ? '<main class="seo-first-render' + (seo.product ? ' seo-product' : seo.article ? ' seo-article' : '') + '"><a href="/">Baga Bay</a>' + body + '<footer>' + [link('/shop','All canvases'), link(JOURNAL.path,'Journal'), ...Object.values(INFO_PAGES).map(p => link(p.path,p.navLabel))].join(' · ') + '</footer></main>' : '') + '</div><script id="bb-catalog" type="application/json">' + scriptJson(publicCatalog(active)) + '</script>' + (shared ? '<script id="bb-site" type="application/json">' + scriptJson(shared) + '</script>' : '')) };
}
