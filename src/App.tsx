import { AnalyticsConsent } from './components/AnalyticsConsent';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { Product } from './types/commerce';
import { INITIAL_PRODUCTS } from './catalog/products';
import { StorefrontView } from './components/StorefrontView';
import { BackgroundCanvases } from './components/BackgroundCanvases';
import { FlyingCanvas } from './components/FlyingCanvas';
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
export default function App() {
  const [route, setRoute] = useState<Route>(() => resolve(window.location.pathname));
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
      setRoute(resolve(window.location.pathname));
      const y = typeof e.state?.y === 'number' ? e.state.y : 0;
      let tries = 0;
      const apply = () => { window.scrollTo({ top: y, behavior: 'auto' }); if (Math.abs(window.scrollY - y) > 2 && tries++ < 25) window.setTimeout(apply, 40); };
      requestAnimationFrame(() => requestAnimationFrame(apply));
    };
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('popstate', pop);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('scroll', save); window.clearTimeout(t); };
  }, []);
  useEffect(() => { updatePageSeo(window.location.pathname, products); }, [route, products]);
  const navigate = useCallback((target: Route) => {
    const path = target.kind === 'product' ? productPath(target) : target.kind === 'info' ? INFO_PAGES[target.slug].path : target.kind === 'admin' ? '/admin' : target.kind === 'shop' ? (target.collection ? `/shop?c=${encodeURIComponent(target.collection)}` : '/shop') : '/';
    try { window.history.replaceState({ ...(window.history.state ?? {}), y: window.scrollY }, ''); } catch { /* ignore */ }
    if (window.location.pathname + window.location.search !== path) window.history.pushState({}, '', path);
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);
  const fallback = <main className="premium-content" role="status">Loading BagaBay…</main>;
  if (route.kind === 'admin') return <Suspense fallback={fallback}>{!adminToken ? <AdminAuthGate onAuthenticated={setAdminToken} onBackToStore={() => navigate({ kind: 'home' })}/> : <AdminCrmView token={adminToken} onLogout={() => setAdminToken(null)} onOpenStorefront={() => { fetchProducts(); navigate({ kind: 'home' }); }} onCatalogMutated={fetchProducts}/>}</Suspense>;
  if (route.kind === 'info') return <Suspense fallback={fallback}><InfoPageView slug={route.slug} onNavigatePage={slug => navigate({ kind: 'info', slug })} onBackToStore={() => navigate({ kind: 'home' })}/></Suspense>;
  return <><AnalyticsConsent routeKey={window.location.pathname}/><BackgroundCanvases products={products}/><FlyingCanvas products={products}/><StorefrontView products={products} loading={false} shopKey={window.location.search} page={route.kind === 'product' ? 'product' : route.kind === 'shop' ? 'shop' : route.kind === 'notFound' ? 'notFound' : 'home'} productSlug={route.kind === 'product' ? route.slug : undefined} onNavigateProduct={p => navigate({ kind: 'product', slug: p.slug })} onNavigateShop={collection => navigate({ kind: 'shop', collection })} onNavigateHome={() => navigate({ kind: 'home' })} onNavigatePage={slug => navigate({ kind: 'info', slug })}/></>;
}
