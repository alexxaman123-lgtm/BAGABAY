import { Fragment, useEffect, useState, type ReactNode } from 'react';
import type { Product } from '../types/commerce';
import { findBySlug } from '../catalog/editorial';
import { collectionPath, COLLECTIONS, publishedCollections, worksIn, type Collection } from '../data/collections';
import { ARTICLES, articlePath, findArticle, JOURNAL, type Article } from '../data/journal';
import type { ArticleText, Block } from '../data/journalArticles';
import { CanvasProductCard } from './CanvasProductCard';

/** What a page inside the storefront can do with products. */
export interface ShopActions { products: Product[]; wishlistIds: string[]; toggleWishlist: (id: string) => void; openProduct: (product: Product) => void }

const Grid = ({ works, shop }: { works: Product[]; shop: ShopActions }) => <div className="catalog-grid">{works.map(p => <CanvasProductCard key={p.id} product={p} isWishlisted={shop.wishlistIds.includes(p.id)} onToggleWishlist={shop.toggleWishlist} onOpenProduct={shop.openProduct} />)}</div>;

const Breadcrumb = ({ steps, here }: { steps: [string, string][]; here: string }) => <nav className="page-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a>{steps.map(([name, path]) => <Fragment key={path}><span aria-hidden="true">/</span><a href={path}>{name}</a></Fragment>)}<span aria-hidden="true">/</span><span aria-current="page">{here}</span></nav>;

export const longDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00Z'));

function ArticleCards({ articles, level = 'h3' }: { articles: Article[]; level?: 'h2' | 'h3' }) {
  const Title = level;
  return <div className="journal-grid">{articles.map(a => <a key={a.slug} href={articlePath(a.slug)}>
    <img src={a.cover} srcSet={`${a.cover.replace('.webp', '-sm.webp')} 720w, ${a.cover} 1200w`} sizes="(max-width: 767px) 92vw, (max-width: 1023px) 46vw, 430px" alt={a.coverAlt} loading="lazy" decoding="async" width={720} height={540} />
    <Title>{a.title}</Title><p>{a.description}</p>
  </a>)}</div>;
}

export function CollectionPage({ collection, shop }: { collection: Collection; shop: ShopActions }) {
  const related = publishedCollections(shop.products).filter(c => collection.related.includes(c.slug));
  return <div className="reading">
    <Breadcrumb steps={[['All canvases', '/shop']]} here={collection.name} />
    <header><h1>{collection.h1}</h1><p className="lede">{collection.intro}</p></header>
    <Grid works={worksIn(collection, shop.products)} shop={shop} />
    <div className="reading-body reading-wide">
      {collection.sections.map(section => <section key={section.heading}><h2>{section.heading}</h2>{section.paragraphs.map(text => <p key={text}>{text}</p>)}</section>)}
      <section className="reading-faq"><h2>Questions</h2>{collection.questions.map(q => <details key={q.question}><summary>{q.question}</summary><p>{q.answer}</p></details>)}</section>
    </div>
    <section className="reading-wide"><h2>From the Journal</h2><ArticleCards articles={collection.journal.map(slug => findArticle(slug)!)} /></section>
    <nav className="theme-links" aria-label="Related collections">{related.map(c => <a key={c.slug} href={collectionPath(c.slug)}>{c.name}</a>)}<a href="/shop">All canvases</a></nav>
  </div>;
}

export function JournalPage() {
  return <div className="reading">
    <Breadcrumb steps={[]} here="Journal" />
    <header><h1>{JOURNAL.name}</h1><p className="lede">Notes on choosing, placing and looking after art, and the stories behind it.</p></header>
    <ArticleCards articles={ARTICLES} level="h2" />
  </div>;
}

/** Turns [text](/address) into links. */
function linked(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? <a key={i} href={link[2]}>{link[1]}</a> : part;
  });
}
function BlockView({ block }: { block: Block }) {
  if (typeof block === 'string') return <p>{linked(block)}</p>;
  if ('h' in block) return <h2>{block.h}</h2>;
  if ('ul' in block) return <ul>{block.ul.map(item => <li key={item}>{linked(item)}</li>)}</ul>;
  if ('ol' in block) return <ol>{block.ol.map(item => <li key={item}>{linked(item)}</li>)}</ol>;
  return <div className="reading-table"><table><thead><tr>{block.table.head.map(cell => <th key={cell} scope="col">{cell}</th>)}</tr></thead><tbody>{block.table.rows.map(row => <tr key={row[0]}>{row.map(cell => <td key={cell}>{linked(cell)}</td>)}</tr>)}</tbody></table></div>;
}

export function ArticlePage({ article, shop }: { article: Article; shop: ShopActions }) {
  const [text, setText] = useState<ArticleText | null>(null);
  useEffect(() => {
    let current = true;
    void import('../data/journalArticles').then(module => { if (current) setText(module.ARTICLE_TEXT[article.slug]); });
    return () => { current = false; };
  }, [article.slug]);
  const works = article.works.map(slug => findBySlug(shop.products, slug)).filter((p): p is Product => Boolean(p && p.status === 'active'));
  const collection = publishedCollections(shop.products).find(c => c.slug === article.collection);
  return <div className="reading">
    <Breadcrumb steps={[['Journal', JOURNAL.path]]} here={article.title} />
    <article>
      <header><h1>{article.title}</h1><p className="lede">{article.description}</p>
        <p className="meta">{JOURNAL.author} · <time dateTime={article.date}>{longDate(article.date)}</time> · {article.minutes} minute read</p></header>
      <img className="cover" src={article.cover} srcSet={`${article.cover.replace('.webp', '-sm.webp')} 720w, ${article.cover} 1200w`} sizes="(max-width: 1360px) 94vw, 1360px" alt={article.coverAlt} fetchPriority="high" decoding="async" width={1200} height={675} />
      <div className="reading-body" aria-busy={!text}>
        {text?.blocks.map((block, i) => <BlockView key={i} block={block} />)}
        {text && <aside className="sources"><p>Sources and further reading</p><ul>{text.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></li>)}</ul></aside>}
      </div>
    </article>
    {works.length > 0 && <section className="reading-wide"><h2>Canvases to go with this</h2><Grid works={works} shop={shop} />{collection && <nav className="theme-links" aria-label="Collection"><a href={collectionPath(collection.slug)}>{collection.name}</a></nav>}</section>}
    <section className="reading-wide"><h2>Read next</h2><ArticleCards articles={article.related.map(slug => findArticle(slug)!)} /></section>
  </div>;
}

export const collectionBySlug = (slug: string) => COLLECTIONS.find(c => c.slug === slug);
