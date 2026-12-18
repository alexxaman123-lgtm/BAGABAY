import { analyticsPage } from './utils/analytics';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Product } from './types/commerce';
import { INITIAL_PRODUCTS } from './catalog/products';
import { StorefrontView } from './components/StorefrontView';
import { INFO_PAGES, resolveInfoPageFromPath, type InfoPageSlug } from './data/legalPages';
import { productPath, updatePageSeo } from './utils/seo';
import { collectionPath, publishedCollections } from './data/collections';
import { articlePath, findArticle, JOURNAL } from './data/journal';
import { jumpTo, markReturning, type ScrollPlace } from './utils/scrollPosition';
import { ArticlePage, collectionBySlug, CollectionPage, JournalPage, type ShopActions } from './components/ContentPages';

const AdminAuthGate = lazy(() => import('./components/AdminAuthGate').then(m => ({ default: m.AdminAuthGate })));
const AdminCrmView = lazy(() => import('./components/AdminCrmView').then(m => ({ default: m.AdminCrmView })));
const InfoPageView = lazy(() => import('./components/InfoPageView').then(m => ({ default: m.InfoPageView })));

type Route = { kind: 'home' | 'admin' | 'notFound' } | { kind: 'shop'; collection?: string } | { kind: 'product'; slug: string } | { kind: 'info'; slug: InfoPageSlug } | { kind: 'collection'; slug: string } | { kind: 'journal'; slug?: string };
const pathOf = (target: Route): string => target.kind === 'product' ? productPath(target) : target.kind === 'info' ? INFO_PAGES[target.slug].path : target.kind === 'collection' ? collectionPath(target.slug)
  : target.kind === 'journal' ? (target.slug ? articlePath(target.slug) : JOURNAL.path) : target.kind === 'admin' ? '/admin' : target.kind === 'shop' ? (target.collection ? `/shop?c=${encodeURIComponent(target.collection)}` : '/shop') : '/';
function resolve(path: string): Route {
  path = path.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/admin' || path.startsWith('/admin/')) return { kind: 'admin' };
  const info = resolveInfoPageFromPath(path);
  if (info) return { kind: 'info', slug: info };
  const match = /^\/products\/([a-z0-9-]+)$/.exec(path);
  if (match) return { kind: 'product', slug: match[1] };
  const collection = /^\/collections\/([a-z0-9-]+)$/.exec(path);
  if (collection && collectionBySlug(collection[1])) return { kind: 'collection', slug: collection[1] };
  if (path === JOURNAL.path) return { kind: 'journal' };
  const article = /^\/journal\/([a-z0-9-]+)$/.exec(path);
  if (article && findArticle(article[1])) return { kind: 'journal', slug: article[1] };
  return { kind: path === '/' ? 'home' : path === '/shop' ? 'shop' : 'notFound' };
}
/** Products open over the page they were chosen on, which stays in place behind them. `search` belongs to that page. */
interface View { route: Route; search: string; behind: { route: Route; search: string } | null }
const HOSTS = ['home', 'shop', 'collection', 'journal'];
const samePage = (a: { route: Route; search: string }, b: { route: Route; search: string }) => a.search === b.search && pathOf(a.route).split('?')[0] === pathOf(b.route).split('?')[0];
const advance = (from: View, route: Route): View => ({
  route, search: window.location.search,
  behind: route.kind !== 'product' ? null : from.behind ?? (HOSTS.includes(from.route.kind) ? { route: from.route, search: from.search } : null),
});
export default function App() {
  const [view, setView] = useState<View>(() => ({ route: resolve(window.location.pathname), search: window.location.search, behind: null }));
  const latest = useRef(view);
  /** Where the next page starts. Applied in the same frame the page is drawn, before it can be seen anywhere else. */
  const place = useRef<(ScrollPlace & { back?: boolean }) | null>(null);
  const show = useCallback((route: Route) => { latest.current = advance(latest.current, route); setView(latest.current); return latest.current; }, []);
  useLayoutEffect(() => {
    const next = place.current;
    if (!next) return;
    place.current = null;
    jumpTo(next);
    // Observers report on the next frames; after that, sections further down make their usual entrance.
    if (next.back) requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => markReturning(false))));
  }, [view]);
  const { route, behind } = view;
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>(() => {
    try { const seed = document.getElementById('bb-catalog')?.textContent; return seed ? JSON.parse(seed) as Product[] : INITIAL_PRODUCTS; }
    catch { return INITIAL_PRODUCTS; }
  });
  const fetchProducts = useCallback(async () => {
    try {
      const response = await fetch('/api/products', { headers: { Accept: 'application/json' } });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
      const data = await response.json() as { products?: Product[] };
      if (Array.isArray(data.products)) setProducts(data.products);
    } catch { /* Keep the server-rendered catalog during a temporary connection failure. */ }
  }, []);
  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => {
    // Back/forward inside the site restores the exact scroll spot saved on that history entry.
    let t = 0;
    const save = () => { window.clearTimeout(t); t = window.setTimeout(() => { try { window.history.replaceState({ ...(window.history.state ?? {}), y: window.scrollY }, ''); } catch { /* ignore */ } }, 200); };
    const pop = (e: PopStateEvent) => {
      const wasOver = latest.current.behind, now = show(resolve(window.location.pathname));
      // The page behind a product never moved, so there is nothing to restore when one opens or closes.
      if (now.behind || (wasOver && samePage(wasOver, now))) return;
      place.current = { y: typeof e.state?.y === 'number' ? e.state.y : 0, back: true };
      markReturning(true);
    };
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('popstate', pop);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('scroll', save); window.clearTimeout(t); };
  }, [show]);
  useEffect(() => { updatePageSeo(window.location.pathname, products); }, [route, products]);
  useEffect(() => {
    if (route.kind !== 'info' && route.kind !== 'admin') void analyticsPage();
  }, [route]);
  const navigate = useCallback((target: Route, section?: string) => {
    const path = pathOf(target);
    try { window.history.replaceState({ ...(window.history.state ?? {}), y: window.scrollY }, ''); } catch { /* ignore */ }
    const before = latest.current, depth = before.behind ? Number(window.history.state?.depth) || 0 : 0;
    if (window.location.pathname + window.location.search !== path) window.history.pushState(target.kind === 'product' ? { depth: depth + 1 } : {}, '', path);
    place.current = section ? { target: section } : { y: 0 };
    // A product opens over its page, which keeps its place underneath.
    if (show(target).behind) place.current = null;
  }, [show]);
  const navigatePath = useCallback((path: string) => {
    const url = new URL(path, window.location.origin), target = resolve(url.pathname);
    navigate(target.kind === 'shop' ? { kind: 'shop', collection: url.searchParams.get('c') ?? undefined } : target);
  }, [navigate]);
  useEffect(() => {
    // Plain links to our own pages move without a reload, wherever they are written. Anything a component already handled is left alone.
    const click = (event: MouseEvent) => {
      if (latest.current.route.kind === 'admin' || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link || link.target || link.hasAttribute('download') || link.origin !== window.location.origin || link.hash) return;
      if (['admin', 'notFound'].includes(resolve(link.pathname).kind)) return;
      event.preventDefault();
      navigatePath(link.pathname + link.search);
    };
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
  }, [navigatePath]);
  /** Back to the page behind, however many products were opened on the way. */
  const closeProduct = useCallback(() => {
    const depth = Number(window.history.state?.depth) || 0, page = latest.current.behind;
    if (depth) window.history.go(-depth); else navigate(page?.route ?? { kind: 'shop' });
  }, [navigate]);
  // Leaving the CRM must load a fresh document with the storefront's own script policy.
  const openStore = () => window.location.assign('/');
  const fallback = route.kind==='admin' ? <main role="status" style={{minHeight:'100dvh',display:'grid',placeItems:'center',background:'#09090b',color:'#c8afff',letterSpacing:'.14em'}}>BAGABAY</main> : <main className="premium-content" role="status">Loading BagaBay…</main>;
  if (route.kind === 'admin') return <Suspense fallback={fallback}>{!adminToken ? <AdminAuthGate onAuthenticated={setAdminToken} onBackToStore={openStore}/> : <AdminCrmView token={adminToken} onLogout={() => setAdminToken(null)} onOpenStorefront={openStore} onCatalogMutated={fetchProducts}/>}</Suspense>;
  const page = behind ?? view, shown = page.route;
  const collection = shown.kind === 'collection' ? publishedCollections(products).find(c => c.slug === shown.slug) : undefined;
  const content = shown.kind === 'info' ? () => <Suspense fallback={fallback}><InfoPageView key={shown.slug} slug={shown.slug} /></Suspense>
    : collection ? (shop: ShopActions) => <CollectionPage key={collection.slug} collection={collection} shop={shop} />
    : shown.kind === 'journal' ? (shop: ShopActions) => shown.slug ? <ArticlePage key={shown.slug} article={findArticle(shown.slug)!} shop={shop} /> : <JournalPage />
    : undefined;
  return <StorefrontView products={products} loading={false} shopKey={page.search} page={content ? 'content' : shown.kind === 'product' || shown.kind === 'shop' || shown.kind === 'home' ? shown.kind : 'notFound'} content={content} onNavigatePath={navigatePath} productSlug={route.kind === 'product' ? route.slug : undefined} onCloseProduct={closeProduct} onNavigateProduct={p => navigate({ kind: 'product', slug: p.slug })} onNavigateShop={collection => navigate({ kind: 'shop', collection })} onNavigateHome={section => navigate({ kind: 'home' }, section)} onNavigatePage={slug => navigate({ kind: 'info', slug })}/>;
}
