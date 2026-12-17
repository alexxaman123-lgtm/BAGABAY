import { useState } from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { collectionPath, collectionsWith, publishedCollections, worksIn } from '../data/collections';
import type { Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import { productPath } from '../utils/seo';
import type { Desk } from './types';
import { Chip, Empty, Finder, plural, Sheet, Tabs, Thumb } from './ui';

const options = (product: Product) => Object.values(product.variants);
const priceRange = (product: Product) => { const prices = options(product).map(v => v.priceInr); return formatInr(Math.min(...prices)) + (Math.max(...prices) > Math.min(...prices) ? ' to ' + formatInr(Math.max(...prices)) : ''); };
/** Options a customer can order that Qikink has no product code for. */
export const missingCodes = (product: Product) => options(product).filter(v => v.inStock && v.fulfillmentProvider !== 'supplier' && !v.qikinkSku).length;
const SHAPES = { portrait: 'Portrait', landscape: 'Landscape', square: 'Square' } as const;

export function Products({ desk, onRemoved }: { desk: Desk; onRemoved: () => void }) {
  const { products } = desk.data, [view, setView] = useState<'all' | 'active' | 'draft'>('all'), [category, setCategory] = useState(''), [shape, setShape] = useState(''), [query, setQuery] = useState('');
  const [asked, setAsked] = useState<Product | null>(null), [busy, setBusy] = useState(false), q = query.trim().toLowerCase();
  const found = products.filter(p => (!category || p.category === category) && (!shape || (p.canvasFamily ?? 'portrait') === shape) && (!q || [p.title, p.zodiacSign, p.category, ...options(p).map(v => v.qikinkSku)].some(text => text.toLowerCase().includes(q))));
  const list = found.filter(p => view === 'all' || p.status === view);
  const remove = async () => {
    setBusy(true);
    const result = await desk.send('/api/admin/products/' + encodeURIComponent(asked!.id), 'DELETE');
    if (result.ok) { await desk.refresh(); onRemoved(); desk.say(asked!.title + ' was removed from the store.'); setAsked(null); } else desk.say(result.data.error || 'The artwork was not removed.', false);
    setBusy(false);
  };
  return <>
    <div className="adm-bar">
      <Tabs label="Visibility" value={view} onChange={setView} options={[{ id: 'all', label: 'All', count: found.length }, { id: 'active', label: 'On sale', count: found.filter(p => p.status === 'active').length }, { id: 'draft', label: 'Draft', count: found.filter(p => p.status === 'draft').length }]} />
      <label className="adm-select"><span className="sr-only">Collection</span><select value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{[...new Set(products.map(p => p.category))].map(name => <option key={name}>{name}</option>)}</select></label>
      <label className="adm-select"><span className="sr-only">Shape</span><select value={shape} onChange={event => setShape(event.target.value)}><option value="">All shapes</option>{Object.entries(SHAPES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <Finder value={query} onChange={setQuery} label="Search artwork, subject or SKU" />
    </div>
    <div className="adm-card" data-flush>{list.length ? <div className="adm-scroll"><table className="adm-table adm-table-tap"><thead><tr><th scope="col">Artwork</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Options</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>{list.map(p => <tr key={p.id} onClick={() => desk.editProduct(p)}>
        <td data-head><span className="adm-art"><Thumb src={p.imageUrl} size={56} /><span><button type="button" className="adm-row-link" onClick={event => { event.stopPropagation(); desk.editProduct(p); }}>{p.title}</button><small>{[p.zodiacSign, SHAPES[p.canvasFamily ?? 'portrait'], p.isBestSeller && 'Bestseller', p.isHotSelling && 'Hot selling'].filter(Boolean).join(', ')}</small></span></span></td>
        <td data-label="Category">{p.category}</td><td data-label="Price" className="adm-nowrap">{priceRange(p)}</td>
        <td data-label="Options">{options(p).filter(v => v.inStock).length} of {options(p).length} in stock{missingCodes(p) > 0 && <small className="adm-bad">{plural(missingCodes(p), 'SKU')} missing</small>}</td>
        <td data-label="Status">{p.status === 'active' ? <Chip tone="delivered">On sale</Chip> : <Chip tone="cancelled">Draft</Chip>}</td>
        <td className="adm-actions" onClick={event => event.stopPropagation()}>{p.status === 'active' && <a className="adm-icon" href={productPath(p)} target="_blank" rel="noreferrer" aria-label={'See ' + p.title + ' in the store'}><ExternalLink size={17} aria-hidden="true" /></a>}<button type="button" className="adm-icon" aria-label={'Edit ' + p.title} onClick={() => desk.editProduct(p)}><Pencil size={17} aria-hidden="true" /></button><button type="button" className="adm-icon" data-bad aria-label={'Remove ' + p.title} onClick={() => setAsked(p)}><Trash2 size={17} aria-hidden="true" /></button></td></tr>)}</tbody></table></div>
      : <Empty>{products.length ? 'No artworks match.' : 'Add your first artwork to open the store.'}</Empty>}</div>
    {asked && <Sheet kind="ask" title={'Remove ' + asked.title + '?'} busy={busy} onClose={() => setAsked(null)}><div className="adm-sheet-body"><p>It leaves the store straight away, and its page stops working. Past orders keep their details. To hide it for now instead, edit it and choose Draft.</p><div className="adm-ask"><button type="button" className="adm-button" disabled={busy} onClick={() => setAsked(null)}>Keep it</button><button type="button" className="adm-button adm-danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Removing' : 'Remove artwork'}</button></div></div></Sheet>}
  </>;
}

export function Collections({ desk }: { desk: Desk }) {
  const { products } = desk.data, live = publishedCollections(products), loose = products.filter(p => p.status === 'active' && !collectionsWith(p).length);
  return <>
    <p className="adm-lead">Themed pages on the store. Artworks join or leave them as they go on sale or to draft. The page text and the choice of artworks are part of the website’s code.</p>
    <div className="adm-tiles">{live.map(collection => { const works = worksIn(collection, products); return <article key={collection.slug} className="adm-card"><div className="adm-fan">{works.slice(0, 4).map(p => <Thumb key={p.id} src={p.imageUrl} size={64} />)}</div><h2>{collection.name}</h2><p className="adm-muted">{plural(works.length, 'artwork')} on sale{works.length < collection.works.length ? ', ' + (collection.works.length - works.length) + ' not on sale' : ''}</p><a className="adm-link" href={collectionPath(collection.slug)} target="_blank" rel="noreferrer">See the page<ExternalLink size={14} aria-hidden="true" /></a></article>; })}</div>
    {loose.length > 0 && <p className="adm-note">Not in any themed page: {loose.map(p => p.title).join(', ')}. They still appear under Shop all.</p>}
  </>;
}
