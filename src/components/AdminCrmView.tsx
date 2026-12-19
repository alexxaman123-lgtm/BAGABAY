import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Brand } from './Prism';
import { ArtStudio } from '../admin/ArtStudio';
import { revealDrawer, useWorkspaceMotion } from '../admin/motion';
import { Integrations } from '../admin/Integrations';
import { Sheet, buyer, Thumb, moment } from '../admin/ui';
import { Bell, Blocks, BarChart3, CreditCard, ExternalLink, FileText, History as Clock, Image, IndianRupee, Layers, LayoutDashboard, LogOut, Menu, Monitor, Package, PanelLeft, PanelsTopLeft, Plus, RefreshCw, Search, Settings as Gear, ShoppingCart, Ticket, Truck, Users } from 'lucide-react';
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
import '../admin/motion.css';

const SECTIONS: { id: Section; label: string; icon: typeof Menu; group: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Workspace' },
  { id: 'orders', label: 'Orders', icon: ShoppingCart, group: 'Workspace' },
  { id: 'customers', label: 'Customers', icon: Users, group: 'Workspace' },
  { id: 'fulfilment', label: 'Fulfilment', icon: Truck, group: 'Workspace' },
  { id: 'payments', label: 'Payments', icon: CreditCard, group: 'Workspace' },
  { id: 'products', label: 'Products', icon: Package, group: 'Store' },
  { id: 'studio', label: 'Art studio', icon: PanelsTopLeft, group: 'Store' },
  { id: 'collections', label: 'Collections', icon: Layers, group: 'Store' },
  { id: 'pricing', label: 'Pricing', icon: IndianRupee, group: 'Store' },
  { id: 'coupons', label: 'Coupons', icon: Ticket, group: 'Store' },
  { id: 'website', label: 'Website', icon: Monitor, group: 'Store' },
  { id: 'media', label: 'Media library', icon: Image, group: 'Store' },
  { id: 'content', label: 'Content & journal', icon: FileText, group: 'Store' },
  { id: 'seo', label: 'SEO', icon: Search, group: 'Store' },
  { id: 'integrations', label: 'Integrations', icon: Blocks, group: 'Manage' },
  { id: 'history', label: 'History & backups', icon: Clock, group: 'Manage' },
  { id: 'settings', label: 'Settings', icon: Gear, group: 'Manage' },
];
const fromAddress = (): Section => SECTIONS.find(s => '#' + s.id === window.location.hash)?.id ?? 'overview';
const NARROW = 'bb_admin_narrow';
const wasNarrow = () => { try { return window.localStorage.getItem(NARROW) === '1'; } catch { return false; } };

function LoadingBoard({ ready }: { ready: boolean }) {
  const [finished, setFinished] = useState(ready);
  if (finished) return null;
  return <div className="bb-skeleton" data-ready={ready || undefined} role="status" aria-label="Loading workspace" aria-hidden={ready}
    onAnimationEnd={event => { if (event.target === event.currentTarget && ready) setFinished(true); }}>
    <div className="bb-kpis"><i/><i/><i/><i/></div><i/><i/>
  </div>;
}

interface AdminCrmViewProps { token: string; onLogout: () => void; onOpenStorefront: () => void; onCatalogMutated: () => void }

export function AdminCrmView({ token, onLogout, onOpenStorefront, onCatalogMutated }: AdminCrmViewProps) {
  const [section, setSection] = useState(fromAddress), [start, setStart] = useState(''), [visit, setVisit] = useState(0);
  const [data, setData] = useState<Dashboard | null>(null), [stale, setStale] = useState(false), [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null), [editing, setEditing] = useState<{ product: Product | null } | null>(null);
  const [narrow, setNarrow] = useState(wasNarrow), [menu, setMenu] = useState<DOMRect | null>(null), [period, setPeriod] = useState(firstPeriod), [said, setSaid] = useState<{ text: string; ok: boolean } | null>(null);
  const [searching, search] = useState<DOMRect | null>(null), [query,write] = useState(''), [notes,showNotes] = useState<DOMRect | null>(null);
  const workspace = useWorkspaceMotion(), sidebar = useRef<HTMLElement>(null), searchButton = useRef<HTMLButtonElement>(null);
  const [shortlist, setShortlist] = useState<string[]>([]);
  const openSearch = useCallback(() => {
    write('');
    search(searchButton.current?.getBoundingClientRect() ?? null);
  }, []);
  useLayoutEffect(() => {
    if (menu && sidebar.current) return revealDrawer(sidebar.current, menu);
  }, [menu]);
  useEffect(()=>{
    const onKey=(event:KeyboardEvent)=>{
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k' && !document.querySelector('dialog[open]')) {
        event.preventDefault();setMenu(null);openSearch();
      }
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[openSearch]);
  const leave = useRef(onLogout); leave.current = onLogout;

  const send = useCallback<Desk['send']>(async (path, method, body) => {
    try {
      const response = await fetch(path, { method, headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (response.status === 401) leave.current();
      return { ok: response.ok, data: await response.json().catch(() => ({})) };
    } catch { return { ok: false, data: { error: 'No connection. Check your internet and try again.' } as never }; }
  }, [token]);
  const requestId = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    const result = await send<Dashboard>('/api/admin/dashboard', 'GET');
    if (id !== requestId.current) return;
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
  useEffect(() => { if (!menu) return; const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(null); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [menu]);

  const go = useCallback((next: Section, search = '') => { setSection(next); setStart(search); setVisit(n => n + 1); setMenu(null); setSaid(null); window.history.replaceState(window.history.state, '', '#' + next); window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  const say = useCallback((text: string, ok = true) => setSaid({ text, ok }), []);
  const desk = useMemo<Desk | null>(() => data && { data, go, openOrder: setOrderId, editProduct: product => setEditing({ product }), refresh, send, say }, [data, go, refresh, send, say]);
  const fold = () => setNarrow(was => { try { window.localStorage.setItem(NARROW, was ? '0' : '1'); } catch { /* Only remembered where the browser allows it. */ } return !was; });
  const signOut = async () => { await send('/api/admin/logout', 'POST'); onLogout(); };
  const waiting = data?.orders.filter(o => !o.isTest && o.status === 'pending').length ?? 0, order = data?.orders.find(o => o.id === orderId), current = SECTIONS.find(s => s.id === section)!;

  const q = query.trim().toLowerCase().replace(/^#/, '');
  const pages = SECTIONS.filter(s=>s.label.toLowerCase().includes(q));
  const matches = q ? data?.orders.filter(o=>[o.orderNumber,buyer(o),o.shippingAddress.email,o.shippingAddress.phone,o.shippingAddress.city].some(v=>v?.toLowerCase().includes(q))).slice(0,6) ?? [] : [];
  const products = q ? data?.products.filter(p=>p.title.toLowerCase().includes(q)).slice(0,5) ?? [] : [];
  return <div className="adm" ref={workspace} data-narrow={narrow || undefined} data-menu={!!menu || undefined}>
    <aside ref={sidebar} className="adm-side" id="adm-menu">
      <div className="adm-brand"><Brand/><button type="button" className="adm-icon adm-fold" onClick={fold} aria-label={narrow ? 'Widen the menu' : 'Narrow the menu'} aria-expanded={!narrow}><PanelLeft size={18} aria-hidden="true" /></button></div>
      <nav aria-label="Admin">{SECTIONS.map((item, i) => <div key={item.id}>{item.group !== (SECTIONS[i - 1]?.group ?? '') && (item.group ? <p>{item.group}</p> : <hr />)}
        <button type="button" aria-current={item.id === section ? 'page' : undefined} aria-label={item.label} title={narrow ? item.label : undefined} onClick={() => go(item.id)}><item.icon size={18} aria-hidden="true" /><span>{item.label}</span>{item.id === 'orders' && waiting > 0 && <b aria-label={waiting + ' pending'}>{waiting}</b>}</button></div>)}</nav>
      <div className="adm-side-end"><button type="button" title={narrow ? 'See the store' : undefined} onClick={onOpenStorefront}><ExternalLink size={18} aria-hidden="true" /><span>See the store</span></button><button type="button" title={narrow ? 'Sign out' : undefined} onClick={() => void signOut()}><LogOut size={18} aria-hidden="true" /><span>Sign out</span></button></div>
    </aside>
    <button type="button" className="adm-shade" tabIndex={-1} aria-label="Close the menu" onClick={() => setMenu(null)} />
    <div className="adm-main">
      <header className="adm-top"><button type="button" className="adm-icon adm-burger" aria-label="Open the menu" aria-expanded={!!menu} aria-controls="adm-menu" onClick={e => setMenu(e.currentTarget.getBoundingClientRect())}><Menu size={20} aria-hidden="true" /></button><button type="button" className="bb-search" aria-label="Search workspace" ref={searchButton} onClick={openSearch}><Search size={17}/><span>Search orders, products, customers…</span><kbd>⌘ K</kbd></button>
        <span className="bb-online" data-off={stale||!desk||undefined}><i/>{stale?'Offline':desk?'Connected':'Connecting'}</span>
        <button type="button" className="adm-icon" aria-label="Refresh" disabled={loading} onClick={async () => { setLoading(true); await refresh(); setLoading(false); }}><RefreshCw size={18} aria-hidden="true" className={loading ? 'adm-spin' : undefined} /></button>
        <button type="button" className="adm-icon bb-bell" aria-label="Notifications" onClick={e=>showNotes(e.currentTarget.getBoundingClientRect())}><Bell size={18}/>{!!data?.metrics.unreadNotifications && <i/>}</button>
        <button type="button" className="adm-button adm-primary" aria-label="Add artwork" onClick={() => setEditing({ product: null })}><Plus size={17} aria-hidden="true" /><span>Add artwork</span></button><button type="button" className="bb-avatar" aria-label="Store settings" onClick={()=>go('settings')}>BB</button></header>
      <main key={section + visit}>
        {section!=='overview' && section!=='analytics' && <h1>{current.label}</h1>}
        {stale && <p className="adm-notice" data-bad role="alert">Could not reach the store just now. {data ? 'These figures may be a little old.' : 'Trying again.'}</p>}
        <LoadingBoard ready={!!desk} />
        {!desk ? null
          : section === 'overview' ? <Overview desk={desk} period={period} onPeriod={setPeriod} /> : section === 'integrations' ? <Integrations desk={desk}/> : section === 'orders' ? <Orders desk={desk} start={start} /> : section === 'fulfilment' ? <Fulfilment desk={desk} /> : section === 'payments' ? <Payments desk={desk} />
          : section === 'customers' ? <Customers desk={desk} /> : section === 'analytics' ? <Analytics desk={desk} period={period} onPeriod={setPeriod} /> : section === 'products' ? <Products desk={desk} onRemoved={onCatalogMutated} /> : section === 'studio' ? <ArtStudio desk={desk} start={start} shortlist={shortlist} onShortlist={setShortlist} /> : section === 'collections' ? <Collections desk={desk} />
          : section === 'pricing' ? <Pricing desk={desk} /> : section === 'coupons' ? <Coupons desk={desk} /> : section === 'website' ? <Website desk={desk} /> : section === 'history' ? <History desk={desk} />
          : section === 'media' ? <Media desk={desk} /> : section === 'content' ? <Content /> : section === 'seo' ? <Seo desk={desk} /> : <Settings desk={desk} />}
      </main>
    </div>
    <nav className="bb-dock" aria-label="Quick navigation">
      {SECTIONS.slice(0,4).map(({id,label,icon:Icon})=><button key={id} type="button" aria-current={section===id?'page':undefined} onClick={()=>go(id)}><Icon size={18}/>{label}</button>)}
      <button type="button" aria-controls="adm-menu" aria-expanded={!!menu} onClick={e => setMenu(e.currentTarget.getBoundingClientRect())}><Menu size={18}/>More</button>
    </nav>
    {searching && <Sheet kind="ask" origin={searching} title="Search workspace" onClose={()=>search(null)}>
      <div className="adm-sheet-body bb-results">
        <input type="search" placeholder="Find an order, customer, product or page" aria-label="Search" value={query} onChange={e=>write(e.target.value)}/>
        {matches.map(o=><button key={o.id} onClick={()=>{search(null);setOrderId(o.id);}}><ShoppingCart size={16}/><span>#{o.orderNumber}<small>{buyer(o)}</small></span></button>)}
        {products.map(p=><button key={p.id} onClick={()=>{search(null);setEditing({product:p});}}><Thumb src={p.imageUrl} size={30}/>{p.title}</button>)}
        {pages.map(s=><button key={s.id} onClick={()=>{search(null);go(s.id);}}><s.icon size={16}/>{s.label}</button>)}
        {!matches.length&&!pages.length&&!products.length&&<p className="adm-empty">No matches found.</p>}
      </div>
    </Sheet>}
    {notes && <Sheet origin={notes} title="Notifications" onClose={()=>showNotes(null)}><div className="adm-sheet-body">
      {!!data?.metrics.unreadNotifications && <button className="adm-link" onClick={async()=>{const r=await send('/api/admin/notifications/read','POST',{});if(r.ok) await refresh();else say('Could not update notifications.',false);}}>Mark all as read</button>}
      <ul className="adm-notes">{data?.notifications.map(n=><li key={n.id} data-new={!n.read||undefined}><button disabled={!n.orderId} onClick={()=>{showNotes(null);setOrderId(n.orderId!);}}><b>{n.title}</b><time>{moment(n.createdAt)}</time><span>{n.message}</span></button></li>)}</ul>
      {!data?.notifications.length && <p className="adm-empty">No notifications yet.</p>}
    </div></Sheet>}
    {desk && order && <OrderSheet key={order.id} desk={desk} order={order} onClose={() => setOrderId(null)} />}
    {editing && <AdminProductModal editingProduct={editing.product} token={token} onClose={() => setEditing(null)} onSaved={() => { say(editing.product ? 'Changes saved. They are live in the store.' : 'Artwork added.'); void refresh(); onCatalogMutated(); }} />}
    <p className="adm-said" role="status" data-bad={said && !said.ok || undefined} data-on={Boolean(said) || undefined}>{said?.text}</p>
  </div>;
}
