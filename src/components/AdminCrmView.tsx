import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CreditCard, ExternalLink, FileText, History as Clock, Image, IndianRupee, Layers, LayoutDashboard, LogOut, Menu, Monitor, Package, PanelLeft, Plus, RefreshCw, Search, Settings as Gear, ShoppingCart, Ticket, Truck, Users } from 'lucide-react';
import type { Product } from '../types/commerce';
import { Fulfilment } from '../admin/Fulfilment';
import { Customers, Orders, OrderSheet, Payments } from '../admin/Orders';
import { Analytics, firstPeriod, Overview } from '../admin/Overview';
import { Collections, Products } from '../admin/Products';
import { Content, Media, Seo, Settings } from '../admin/Site';
import { Coupons, History, Pricing, Website } from '../admin/Store';
import type { Dashboard, Desk, Section } from '../admin/types';
import { AdminProductModal } from './AdminProductModal';
import '../admin/admin.css';

const SECTIONS: { id: Section; label: string; icon: typeof Menu; group: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: '' },
  { id: 'orders', label: 'Orders', icon: ShoppingCart, group: 'Sell' }, { id: 'fulfilment', label: 'Fulfilment', icon: Truck, group: 'Sell' }, { id: 'payments', label: 'Payments', icon: CreditCard, group: 'Sell' }, { id: 'customers', label: 'Customers', icon: Users, group: 'Sell' }, { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Sell' },
  { id: 'products', label: 'Products', icon: Package, group: 'Store' }, { id: 'pricing', label: 'Prices and margins', icon: IndianRupee, group: 'Store' }, { id: 'coupons', label: 'Coupons', icon: Ticket, group: 'Store' }, { id: 'website', label: 'Website', icon: Monitor, group: 'Store' }, { id: 'collections', label: 'Collections', icon: Layers, group: 'Store' }, { id: 'media', label: 'Media library', icon: Image, group: 'Store' }, { id: 'content', label: 'Content and journal', icon: FileText, group: 'Store' }, { id: 'seo', label: 'SEO', icon: Search, group: 'Store' },
  { id: 'history', label: 'History and backups', icon: Clock, group: '' }, { id: 'settings', label: 'Settings', icon: Gear, group: '' },
];
const fromAddress = (): Section => SECTIONS.find(s => '#' + s.id === window.location.hash)?.id ?? 'overview';
const NARROW = 'bb_admin_narrow';
const wasNarrow = () => { try { return window.localStorage.getItem(NARROW) === '1'; } catch { return false; } };

interface AdminCrmViewProps { token: string; onLogout: () => void; onOpenStorefront: () => void; onCatalogMutated: () => void }

export function AdminCrmView({ token, onLogout, onOpenStorefront, onCatalogMutated }: AdminCrmViewProps) {
  const [section, setSection] = useState(fromAddress), [start, setStart] = useState(''), [visit, setVisit] = useState(0);
  const [data, setData] = useState<Dashboard | null>(null), [stale, setStale] = useState(false), [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null), [editing, setEditing] = useState<{ product: Product | null } | null>(null);
  const [narrow, setNarrow] = useState(wasNarrow), [menu, setMenu] = useState(false), [period, setPeriod] = useState(firstPeriod), [said, setSaid] = useState<{ text: string; ok: boolean } | null>(null);
  const leave = useRef(onLogout); leave.current = onLogout;

  const send = useCallback<Desk['send']>(async (path, method, body) => {
    try {
      const response = await fetch(path, { method, headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (response.status === 401) leave.current();
      return { ok: response.ok, data: await response.json().catch(() => ({})) };
    } catch { return { ok: false, data: { error: 'No connection. Check your internet and try again.' } as never }; }
  }, [token]);
  const refresh = useCallback(async () => {
    const result = await send<Dashboard>('/api/admin/dashboard', 'GET');
    if (result.ok && result.data.orders) { setData(result.data); setStale(false); } else setStale(true);
  }, [send]);
  // New orders show up by themselves. A hidden tab stays quiet and catches up when it is looked at again.
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') void refresh(); };
    look();
    const timer = window.setInterval(look, 8000);
    document.addEventListener('visibilitychange', look);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, [refresh]);
  useEffect(() => { if (!said) return; const timer = window.setTimeout(() => setSaid(null), 5000); return () => window.clearTimeout(timer); }, [said]);
  useEffect(() => { if (!menu) return; const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [menu]);

  const go = useCallback((next: Section, search = '') => { setSection(next); setStart(search); setVisit(n => n + 1); setMenu(false); window.history.replaceState(window.history.state, '', '#' + next); window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  const say = useCallback((text: string, ok = true) => setSaid({ text, ok }), []);
  const desk = useMemo<Desk | null>(() => data && { data, go, openOrder: setOrderId, editProduct: product => setEditing({ product }), refresh, send, say }, [data, go, refresh, send, say]);
  const fold = () => setNarrow(was => { try { window.localStorage.setItem(NARROW, was ? '0' : '1'); } catch { /* Only remembered where the browser allows it. */ } return !was; });
  const signOut = async () => { await send('/api/admin/logout', 'POST'); onLogout(); };
  const waiting = data?.orders.filter(o => !o.isTest && o.status === 'pending').length ?? 0, order = data?.orders.find(o => o.id === orderId), current = SECTIONS.find(s => s.id === section)!;

  return <div className="adm" data-narrow={narrow || undefined} data-menu={menu || undefined}>
    <aside className="adm-side" id="adm-menu">
      <div className="adm-brand"><span>BAGABAY</span><button type="button" className="adm-icon adm-fold" onClick={fold} aria-label={narrow ? 'Widen the menu' : 'Narrow the menu'} aria-expanded={!narrow}><PanelLeft size={18} aria-hidden="true" /></button></div>
      <nav aria-label="Admin">{SECTIONS.map((item, i) => <div key={item.id}>{item.group !== (SECTIONS[i - 1]?.group ?? '') && (item.group ? <p>{item.group}</p> : <hr />)}
        <button type="button" aria-current={item.id === section ? 'page' : undefined} title={narrow ? item.label : undefined} onClick={() => go(item.id)}><item.icon size={18} aria-hidden="true" /><span>{item.label}</span>{item.id === 'orders' && waiting > 0 && <b aria-label={waiting + ' pending'}>{waiting}</b>}</button></div>)}</nav>
      <div className="adm-side-end"><button type="button" title={narrow ? 'See the store' : undefined} onClick={onOpenStorefront}><ExternalLink size={18} aria-hidden="true" /><span>See the store</span></button><button type="button" title={narrow ? 'Sign out' : undefined} onClick={() => void signOut()}><LogOut size={18} aria-hidden="true" /><span>Sign out</span></button></div>
    </aside>
    <button type="button" className="adm-shade" tabIndex={-1} aria-label="Close the menu" onClick={() => setMenu(false)} />
    <div className="adm-main">
      <header className="adm-top"><button type="button" className="adm-icon adm-burger" aria-label="Open the menu" aria-expanded={menu} aria-controls="adm-menu" onClick={() => setMenu(true)}><Menu size={20} aria-hidden="true" /></button><h1>{current.label}</h1>
        <button type="button" className="adm-icon" aria-label="Refresh" disabled={loading} onClick={async () => { setLoading(true); await refresh(); setLoading(false); }}><RefreshCw size={18} aria-hidden="true" className={loading ? 'adm-spin' : undefined} /></button>
        <button type="button" className="adm-button adm-primary" aria-label="Add artwork" onClick={() => setEditing({ product: null })}><Plus size={17} aria-hidden="true" /><span>Add artwork</span></button></header>
      <main key={section + visit}>
        {stale && <p className="adm-notice" data-bad role="alert">Could not reach the store just now. {data ? 'These figures may be a little old.' : 'Trying again.'}</p>}
        {!desk ? <div className="adm-wait" role="status" aria-label="Loading"><i /><i /><i /><i /></div>
          : section === 'overview' ? <Overview desk={desk} period={period} onPeriod={setPeriod} /> : section === 'orders' ? <Orders desk={desk} start={start} /> : section === 'fulfilment' ? <Fulfilment desk={desk} /> : section === 'payments' ? <Payments desk={desk} />
          : section === 'customers' ? <Customers desk={desk} /> : section === 'analytics' ? <Analytics desk={desk} period={period} onPeriod={setPeriod} /> : section === 'products' ? <Products desk={desk} onRemoved={onCatalogMutated} /> : section === 'collections' ? <Collections desk={desk} />
          : section === 'pricing' ? <Pricing desk={desk} /> : section === 'coupons' ? <Coupons desk={desk} /> : section === 'website' ? <Website desk={desk} /> : section === 'history' ? <History desk={desk} />
          : section === 'media' ? <Media desk={desk} /> : section === 'content' ? <Content /> : section === 'seo' ? <Seo desk={desk} /> : <Settings desk={desk} />}
      </main>
    </div>
    {desk && order && <OrderSheet key={order.id} desk={desk} order={order} onClose={() => setOrderId(null)} />}
    {editing && <AdminProductModal editingProduct={editing.product} token={token} onClose={() => setEditing(null)} onSaved={() => { say(editing.product ? 'Changes saved. They are live in the store.' : 'Artwork added.'); void refresh(); onCatalogMutated(); }} />}
    <p className="adm-said" role="status" data-bad={said && !said.ok || undefined} data-on={Boolean(said) || undefined}>{said?.text}</p>
  </div>;
}
