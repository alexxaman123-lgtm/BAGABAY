import type { Dashboard } from './types';

// Each signed-in workspace owns its own validator. No dashboard data or
// validators are written to browser storage or shared across sessions.
export function createDashboardReader(token: string, events: {
  changed: (snapshot: Dashboard) => void;
  stale: (value: boolean) => void;
  expired: () => void;
}, request: typeof fetch = fetch) {
  let validator: string | null = null;
  let active: AbortController | undefined;

  async function refresh(background = false) {
    // Automatic ticks must not supersede a slow response. A refresh after an
    // edit, on the other hand, must see the result of that edit.
    if (background && active) return;
    active?.abort();
    const current = new AbortController();
    active = current;
    const timeout = setTimeout(() => current.abort(), 20_000);
    try {
      const headers = new Headers({ Authorization: 'Bearer ' + token });
      if (validator) headers.set('If-None-Match', validator);
      const response = await request('/api/admin/dashboard', {
        headers, signal: current.signal, cache: 'no-store', mode: 'same-origin', redirect: 'error',
      });
      if (current !== active) return;
      if (response.status === 401) {
        validator = null;
        events.expired();
        return;
      }
      if (response.status === 304 && validator) {
        events.stale(false);
        return;
      }
      if (!response.ok) throw new Error('Dashboard unavailable');
      const snapshot = await response.json() as Dashboard;
      if (current !== active) return;
      if (!Array.isArray(snapshot?.orders)) throw new Error('Incomplete dashboard');
      events.changed(snapshot);
      validator = response.headers.get('ETag');
      events.stale(false);
    } catch {
      if (current === active) events.stale(true);
    } finally {
      clearTimeout(timeout);
      if (active === current) active = undefined;
    }
  }

  function reset() {
    active?.abort();
    active = undefined;
    validator = null;
  }
  return { refresh, reset };
}
