import { analyticsPage } from './utils/analytics';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { Product } from './types/commerce';
import { INITIAL_PRODUCTS } from './catalog/products';
import { StorefrontView } from './components/StorefrontView';
import { INFO_PAGES, resolveInfoPageFromPath, type InfoPageSlug } from './data/legalPages';
import { productPath, updatePageSeo } from './utils/seo';

const AdminAuthGate = lazy(() => import('./components/AdminAuthGate').then(m => ({ default: m.AdminAuthGate })));
const AdminCrmView = lazy(() => import('./components/AdminCrmView').then(m => ({ default: m.AdminCrmView })));
const InfoPageView = lazy(() => import('./components/InfoPageView').then(m => ({ default: m.InfoPageView })));

type Route = { kind: 'home' | 'admin' | 'notFound' } | { kind: 'shop'; collection?: string } | { kind: 'product'; slug: string } | { kind: 'info'; slug: InfoPageSlug };
function resolve(path: string): Route {
  path = path.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/admin' || path.startsWith('/admin/')) return { kind: 'admin' };
  const info = resolveInfoPageFromPath(path);
  if (info) return { kind: 'info', slug: info };
  const match = /^\/products\/([a-z0-9-]+)$/.exec(path);
  if (match) return { kind: 'product', slug: match[1] };
  return { kind: path === '/' ? 'home' : path === '/shop' ? 'shop' : 'notFound' };
}
/** Products open over the home page or the shop, which stays in place behind them. `search` belongs to that page. */
interface View { route: Route; search: string; behind: { route: Route; search: string } | null }
const advance = (from: View, route: Route): View => ({
  route, search: window.location.search,
  behind: route.kind !== 'product' ? null : from.behind ?? (from.route.kind === 'home' || from.route.kind === 'shop' ? { route: from.route, search: from.search } : null),
});
export default function App() {
  const [view, setView] = useState<View>(() => ({ route: resolve(window.location.pathname), search: window.location.search, behind: null }));
  const latest = useRef(view);
  const show = useCallback((route: Route) => { latest.current = advance(latest.current, route); setView(latest.current); return latest.current; }, []);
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
      if (now.behind || (wasOver && wasOver.route.kind === now.route.kind && wasOver.search === now.search)) return;
      const y = typeof e.state?.y === 'number' ? e.state.y : 0;
      let tries = 0;
      const apply = () => { window.scrollTo({ top: y, behavior: 'auto' }); if (Math.abs(window.scrollY - y) > 2 && tries++ < 25) window.setTimeout(apply, 40); };
      requestAnimationFrame(() => requestAnimationFrame(apply));
    };
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('popstate', pop);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('scroll', save); window.clearTimeout(t); };
  }, [show]);
  useEffect(() => { updatePageSeo(window.location.pathname, products); }, [route, products]);
  useEffect(() => {
    if (route.kind !== 'info' && route.kind !== 'admin') void analyticsPage();
  }, [route]);
  const navigate = useCallback((target: Route) => {
    const path = target.kind === 'product' ? productPath(target) : target.kind === 'info' ? INFO_PAGES[target.slug].path : target.kind === 'admin' ? '/admin' : target.kind === 'shop' ? (target.collection ? `/shop?c=${encodeURIComponent(target.collection)}` : '/shop') : '/';
    try { window.history.replaceState({ ...(window.history.state ?? {}), y: window.scrollY }, ''); } catch { /* ignore */ }
    const before = latest.current, depth = before.behind ? Number(window.history.state?.depth) || 0 : 0;
    if (window.location.pathname + window.location.search !== path) window.history.pushState(target.kind === 'product' ? { depth: depth + 1 } : {}, '', path);
    const now = show(target);
    if (now.behind || (before.behind && before.behind.route.kind === target.kind && before.behind.search === now.search)) return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [show]);
  /** Back to the page behind, however many products were opened on the way. */
  const closeProduct = useCallback(() => {
    const depth = Number(window.history.state?.depth) || 0, page = latest.current.behind;
    if (depth) window.history.go(-depth); else navigate(page?.route ?? { kind: 'shop' });
  }, [navigate]);
  const fallback = <main className="premium-content" role="status">Loading BagaBay…</main>;
  if (route.kind === 'admin') return <Suspense fallback={fallback}>{!adminToken ? <AdminAuthGate onAuthenticated={setAdminToken} onBackToStore={() => navigate({ kind: 'home' })}/> : <AdminCrmView token={adminToken} onLogout={() => setAdminToken(null)} onOpenStorefront={() => { fetchProducts(); navigate({ kind: 'home' }); }} onCatalogMutated={fetchProducts}/>}</Suspense>;
  if (route.kind === 'info') return <Suspense fallback={fallback}><InfoPageView slug={route.slug} onNavigatePage={slug => navigate({ kind: 'info', slug })} onBackToStore={() => navigate({ kind: 'home' })}/></Suspense>;
  const page = behind ?? view;
  return <StorefrontView products={products} loading={false} shopKey={page.search} page={page.route.kind === 'product' ? 'product' : page.route.kind === 'shop' ? 'shop' : page.route.kind === 'notFound' ? 'notFound' : 'home'} productSlug={route.kind === 'product' ? route.slug : undefined} onCloseProduct={closeProduct} onNavigateProduct={p => navigate({ kind: 'product', slug: p.slug })} onNavigateShop={collection => navigate({ kind: 'shop', collection })} onNavigateHome={() => navigate({ kind: 'home' })} onNavigatePage={slug => navigate({ kind: 'info', slug })}/>;
}
