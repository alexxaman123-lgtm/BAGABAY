import { useCallback, useEffect, useState } from 'react';
import type { Product } from './types/commerce';
import { INITIAL_PRODUCTS } from './catalog/products';
import { StorefrontView } from './components/StorefrontView';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminCrmView } from './components/AdminCrmView';

type AppRoute = 'storefront' | 'admin';

function resolveRouteFromPath(pathname: string): AppRoute {
  return pathname.startsWith('/admin') ? 'admin' : 'storefront';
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
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (target: AppRoute) => {
    const path = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (route === 'admin') {
    if (!adminToken) {
      return (
        <AdminAuthGate
          onAuthenticated={(token) => setAdminToken(token)}
          onBackToStore={() => navigate('storefront')}
        />
      );
    }
    return (
      <AdminCrmView
        token={adminToken}
        onLogout={() => setAdminToken(null)}
        onOpenStorefront={() => {
          fetchProducts();
          navigate('storefront');
        }}
        onCatalogMutated={fetchProducts}
      />
    );
  }

  return (
    <StorefrontView
      products={products}
      loading={loadingProducts}
    />
  );
}
