import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Copy, ExternalLink, Upload } from 'lucide-react';
import { collectionPath, publishedCollections } from '../data/collections';
import { ARTICLES, articlePath, JOURNAL } from '../data/journal';
import { INFO_PAGES } from '../data/legalPages';
import { USING_PLACEHOLDER_REVIEWS } from '../data/reviews';
import { applySiteContent } from '../data/applySite';
import { useOffersSummary, useStore } from './Store';
import { pageSeo, productPath, SITE_URL } from '../utils/seo';
import type { Desk } from './types';
import { Card, Chip, day, Empty, Sheet, Facts, Finder, plural, Tabs, Thumb } from './ui';

const Out = ({ href, children }: { href: string; children: string }) => <a className="adm-link" href={href} target="_blank" rel="noreferrer">{children}<ExternalLink size={14} aria-hidden="true" /></a>;

export function Content() {
  return <>
    <p className="adm-lead">The journal and the store’s pages. Policy pages, the FAQ, contact details and collection pages are edited under Website.</p>
    {USING_PLACEHOLDER_REVIEWS && <p className="adm-notice" data-bad role="status">The customer reviews on the home page are sample text, not real reviews. Replace them with real ones before relying on them.</p>}
    <Card title="Journal" flush aside={<Out href={JOURNAL.path}>See the journal</Out>}>
      <ul className="adm-list adm-list-media">{ARTICLES.map(article => <li key={article.slug}><img src={article.cover} alt="" loading="lazy" /><span><b>{article.title}</b><small>{article.description}</small></span><small className="adm-nowrap">{day(article.date)}</small><Out href={articlePath(article.slug)}>Read</Out></li>)}</ul>
    </Card>
    <Card title="Store pages and policies" flush><ul className="adm-list">{Object.values(INFO_PAGES).map(page => <li key={page.path}><span><b>{page.title}</b><small>{page.subtitle}</small></span><Out href={page.path}>See the page</Out></li>)}</ul></Card>
  </>;
}

export function Seo({ desk }: { desk: Desk }) {
  const [view, setView] = useState<'all' | 'fix'>('all'), [query, setQuery] = useState(''), { products } = desk.data;
  const {store,load} = useStore(desk);
  const [editor,edit]=useState<{route:string; title:string; description:string} | null>(null);
  const [saving,setSaving]=useState(false),[problem,setProblem]=useState('');
  const [site,siteReady] = useState<typeof store>(null);
  useEffect(()=>{ if (store) {applySiteContent(store.site); siteReady(store);} },[store]);
  const publish=async(reset=false)=>{
    if (!editor || saving) return;
    setSaving(true);setProblem('');
    const result=await desk.send('/api/admin/seo','PATCH',{...editor,reset});
    if(result.ok) {await load();edit(null);desk.say(reset?'Default search listing restored.':'Search listing updated.');}
    else setProblem(result.data.error||'Could not save.');
    setSaving(false);
  };
  const pages = useMemo(() => {
    const active = products.filter(p => p.status === 'active');
    const paths = ['/', '/shop', ...publishedCollections(active).map(c => collectionPath(c.slug)), ...active.map(productPath), JOURNAL.path, ...ARTICLES.map(a => articlePath(a.slug)), ...Object.values(INFO_PAGES).map(p => p.path)];
    const list = paths.map(path => pageSeo(path, products)), seen = new Map<string, number>();
    for (const page of list) seen.set(page.title, (seen.get(page.title) ?? 0) + 1);
    // Google cuts longer text in its results. These lengths are the usual safe limits, not rules.
    return list.map(page => ({ ...page, issues: [page.title.length > 65 && 'Title may be cut off', page.description.length > 165 && 'Description may be cut off', page.description.length < 50 && 'Description is short', seen.get(page.title)! > 1 && 'Title used twice', !page.image && 'No sharing image'].filter(Boolean) as string[] }));
  }, [products,site]);
  const q = query.trim().toLowerCase(), found = pages.filter(p => !q || [p.title, p.description, p.canonicalPath].some(text => text.toLowerCase().includes(q))), list = found.filter(p => view === 'all' || p.issues.length);
  return <>
    <p className="adm-lead">Review search listings and social previews for your published pages.<Out href="/sitemap.xml">Sitemap</Out><Out href="/robots.txt">Robots file</Out><a className="adm-link" href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Search Console<ExternalLink size={14} aria-hidden="true" /></a></p>
    <div className="bb-audit">
      <button onClick={()=>{setQuery('');setView('all');}}>Pages reviewed<strong>{pages.length}</strong></button>
      <button onClick={()=>{setQuery('');setView('fix');}}>To improve<strong>{pages.filter(p=>p.issues.length).length}</strong></button>
      <div>Sharing images<strong>{pages.filter(p=>p.image).length} / {pages.length}</strong></div>
    </div>
    <div className="adm-bar"><Tabs label="Pages"  value={view} onChange={setView} options={[{ id: 'all', label: 'All pages', count: found.length }, { id: 'fix', label: 'To improve', count: found.filter(p => p.issues.length).length }]} /><Finder value={query} onChange={setQuery} label="Search title, text or address" /></div>
    <div className="adm-card" data-flush>{list.length ? <ul className="adm-results">{list.map(page => <li key={page.canonicalPath}><div><a href={page.canonicalPath} target="_blank" rel="noreferrer">{page.title}</a><cite>{SITE_URL.replace('https://', '') + (page.canonicalPath === '/' ? '' : page.canonicalPath)}</cite><p>{page.description}</p></div><div>{page.issues.length ? page.issues.map(issue => <Chip key={issue} tone="pending">{issue}</Chip>) : <Chip tone="delivered">Good length</Chip>}<small>Title {page.title.length} · Description {page.description.length}</small>
        {site?.role==='owner' && <button className="adm-link" onClick={()=>{setProblem('');edit({route:page.canonicalPath,title:page.title,description:page.description});}}>Edit listing</button>}</div></li>)}</ul> : <Empty>No pages here.</Empty>}</div>
    {editor && <Sheet title="Edit search listing" onClose={()=>edit(null)} busy={saving}>
      <form className="adm-sheet-body" onSubmit={e=>{e.preventDefault();void publish();}}>
        <div className="bb-snippet"><small>{SITE_URL+editor.route}</small><b>{editor.title}</b><p>{editor.description}</p></div>
        <label className="adm-field"><span>Search title · {editor.title.length}/70</span><input value={editor.title} required maxLength={70} onChange={e=>edit({...editor,title:e.target.value})}/></label>
        <br/><label className="adm-field"><span>Meta description · {editor.description.length}/170</span><textarea value={editor.description} rows={5} required maxLength={170} onChange={e=>edit({...editor,description:e.target.value})}/></label>
        <p className="adm-note">This preview is approximate. Search engines may show different text.</p>
        {problem && <p className="adm-notice" data-bad role="alert">{problem}</p>}
        <div className="adm-ask">{site?.site.seo[editor.route] && <button className="adm-button" type="button" disabled={saving} onClick={()=>void publish(true)}>Restore default</button>}
          <button className="adm-button adm-primary" disabled={saving}>Publish listing</button></div>
      </form>
    </Sheet>}
  </>;
}

export function Media({ desk }: { desk: Desk }) {
  const [view, setView] = useState<'all' | 'art' | 'room' | 'journal'>('all'), [query, setQuery] = useState(''), [busy, setBusy] = useState(false), [added, setAdded] = useState<string[]>([]), input = useRef<HTMLInputElement>(null);
  const images = useMemo(() => {
    const list: { url: string; kind: 'art' | 'room' | 'journal'; name: string; use: string }[] = [];
    for (const p of desk.data.products) for (const [url, kind, use] of [[p.imageUrl, 'art', 'Artwork'], [p.studioAngleUrl, 'room', 'Side view'], [p.studioCloseupUrl, 'room', 'Close-up'], [p.roomMockupUrl, 'room', 'Room'], [p.roomMockup2Url, 'room', 'Second room']] as const) if (url && !url.startsWith('slot:')) list.push({ url, kind, name: p.title, use });
    for (const a of ARTICLES) list.push({ url: a.cover, kind: 'journal', name: a.title, use: 'Journal cover' });
    return list;
  }, [desk.data.products]);
  const copy = (url: string) => void navigator.clipboard.writeText(url).then(() => desk.say('Image address copied.'), () => desk.say('Your browser did not allow copying.', false));
  const add = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { desk.say('Choose a PNG, JPG or WEBP image.', false); return; }
    if (file.size > 6 * 1024 * 1024) { desk.say('The image must be smaller than 6 MB.', false); return; }
    setBusy(true);
    const reader = new FileReader();
    reader.onerror = () => { desk.say('Could not read that image.', false); setBusy(false); };
    reader.onload = async () => { const result = await desk.send<{ url?: string }>('/api/admin/upload', 'POST', { dataUrl: reader.result }); if (result.ok && result.data.url) { setAdded(list => [result.data.url!, ...list]); desk.say('Image uploaded.'); } else desk.say(result.data.error || 'Could not upload the image.', false); setBusy(false); };
    reader.readAsDataURL(file);
  };
  const q = query.trim().toLowerCase(), found = images.filter(i => !q || i.name.toLowerCase().includes(q)), list = found.filter(i => view === 'all' || i.kind === view), count = (kind: string) => found.filter(i => i.kind === kind).length;
  const Item = ({ url, name, use }: { url: string; name: string; use: string }) => <li><a href={url} target="_blank" rel="noreferrer" aria-label={'Open ' + name + ', ' + use}><Thumb src={url} size={150} /></a><b>{name}</b><small>{use}</small><button type="button" className="adm-icon" aria-label={'Copy the address of ' + name + ', ' + use} onClick={() => copy(url)}><Copy size={16} aria-hidden="true" /></button></li>;
  return <>
    <p className="adm-lead">Every image the store is using. To use a new one, upload it, copy its address and paste it into an artwork.</p>
    <div className="adm-bar"><Tabs label="Images" value={view} onChange={setView} options={[{ id: 'all', label: 'All', count: found.length }, { id: 'art', label: 'Artworks', count: count('art') }, { id: 'room', label: 'Views and rooms', count: count('room') }, { id: 'journal', label: 'Journal', count: count('journal') }]} /><Finder value={query} onChange={setQuery} label="Search by artwork or article" />
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={add} /><button type="button" className="adm-button" disabled={busy} onClick={() => input.current?.click()}><Upload size={16} aria-hidden="true" />{busy ? 'Uploading' : 'Upload image'}</button></div>
    {added.length > 0 && <Card title="Just uploaded"><p className="adm-note">Copy the address now. Uploaded images are listed here again only once an artwork uses them. Anyone with the address can see the image.</p><ul className="adm-media">{added.map(url => <Item key={url} url={url} name="New image" use={url.split('/').pop()!} />)}</ul></Card>}
    {list.length ? <ul className="adm-media">{list.map(image => <Item key={image.url + image.use + image.name} {...image} />)}</ul> : <Empty>No images match.</Empty>}
  </>;
}

export function Settings({ desk }: { desk: Desk }) {
  const offers = useOffersSummary(desk);
  const { data, go } = desk, on = (yes: boolean, good: string, bad: string) => yes ? <Chip tone="delivered">{good}</Chip> : <Chip tone="pending">{bad}</Chip>;
  return <>
    <p className="adm-lead">How the store is set up right now. Manage tracking and shipping in Integrations.</p>
    <div className="adm-grid-2">
      <Card title="Integrations" aside={<button className="adm-link" onClick={()=>go('integrations')}>Manage</button>}><p className="adm-note">Meta Pixel, Google Analytics and Shiprocket</p></Card>
      <Card title="Payments"><Facts rows={[['Razorpay', on(data.paymentsLive, 'Live', 'Not live')], ['Ways to pay', 'Online, before printing'], ['Records', <button type="button" className="adm-link" onClick={() => go('payments')}>See payments</button>]]} /></Card>
      <Card title="Print fulfilment"><Facts rows={[['Qikink', on(data.qikink.configured, 'Connected', 'Not connected')], ['Sends paid orders by itself', on(data.qikink.autoSyncEnabled, 'On', 'Off')], ['Test and codes', <button type="button" className="adm-link" onClick={() => go('fulfilment')}>See fulfilment</button>]]} /></Card>
      <Card title="Coupons on now" aside={<button type="button" className="adm-link" onClick={() => go('coupons')}>Manage coupons</button>}>{offers.length ? <Facts rows={offers} /> : <p className="adm-note">No coupon is on.</p>}</Card>
      <Card title="Catalogue"><Facts rows={[['On sale', plural(data.products.filter(p => p.status === 'active').length, 'artwork')], ['Draft', plural(data.products.filter(p => p.status === 'draft').length, 'artwork')], ['Address', <Out href={SITE_URL}>{SITE_URL.replace('https://', '')}</Out>]]} /></Card>
    </div>
  </>;
}
