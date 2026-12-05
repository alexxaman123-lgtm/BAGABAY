import { useCallback, useEffect, useState } from 'react';
import type { Product } from './types/commerce';
import { INITIAL_PRODUCTS } from './catalog/products';
import { StorefrontView } from './components/StorefrontView';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminCrmView } from './components/AdminCrmView';
import { InfoPageView } from './components/InfoPageView';
import {
  INFO_PAGES,
  resolveInfoPageFromPath,
  type InfoPageSlug,
} from './data/legalPages';

type AppRoute =
  | { kind: 'storefront' }
  | { kind: 'admin' }
  | { kind: 'info'; slug: InfoPageSlug };

const DEFAULT_DOCUMENT_TITLE = 'BagaBay — Good Vibes. Great Walls. Astrological Wall Art';

function resolveRouteFromPath(pathname: string): AppRoute {
  if (pathname.startsWith('/admin')) {
    return { kind: 'admin' };
  }
  const infoSlug = resolveInfoPageFromPath(pathname);
  if (infoSlug) {
    return { kind: 'info', slug: infoSlug };
  }
  return { kind: 'storefront' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPath(window.location.pathname)
  );
  // Bearer token held strictly in React state memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch('/api/products', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = (await res.json()) as { products?: Product[] };
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      }
    } catch {
      // Static deployment or offline fallback: keep bundled INITIAL_PRODUCTS cleanly
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromPath(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route.kind === 'info') {
      document.title = `${INFO_PAGES[route.slug].title} — BagaBay`;
    } else if (route.kind === 'admin') {
      document.title = 'Admin CRM — BagaBay';
    } else {
      document.title = DEFAULT_DOCUMENT_TITLE;
    }
  }, [route]);

  const navigate = useCallback((target: AppRoute) => {
    const path =
      target.kind === 'admin'
        ? '/admin'
        : target.kind === 'info'
          ? INFO_PAGES[target.slug].path
          : '/';
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (route.kind === 'admin') {
    if (!adminToken) {
      return (
        <AdminAuthGate
          onAuthenticated={(token) => setAdminToken(token)}
          onBackToStore={() => navigate({ kind: 'storefront' })}
        />
      );
    }
    return (
      <AdminCrmView
        token={adminToken}
        onLogout={() => setAdminToken(null)}
        onOpenStorefront={() => {
          fetchProducts();
          navigate({ kind: 'storefront' });
        }}
        onCatalogMutated={fetchProducts}
      />
    );
  }

  if (route.kind === 'info') {
    return (
      <InfoPageView
        slug={route.slug}
        onNavigatePage={(slug) => navigate({ kind: 'info', slug })}
        onBackToStore={() => navigate({ kind: 'storefront' })}
      />
    );
  }

  return (
    <StorefrontView
      products={products}
      loading={loadingProducts}
      onNavigatePage={(slug) => navigate({ kind: 'info', slug })}
    />
  );
}
