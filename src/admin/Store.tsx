import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Download, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { HoldButton } from './HoldButton';
import { costKnown, DEFAULT_PRICING, FRAMES, listedMrp, listedPrice, margin, minimumPrice, normalisePricing, percentOff, SIZES, STRETCHED_ONLY, type PricingRules } from '../catalog/pricing';
import type { Coupon } from '../catalog/coupons';
import { COLLECTIONS } from '../data/collections';
import { INFO_PAGES } from '../data/legalPages';
import type { SiteSettings } from '../data/site';
import type { CanvasFrame, CanvasSize, Product } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import type { Desk } from './types';
import { Card, Chip, Empty, Facts, moment, plural, Sheet, Tabs } from './ui';

export interface HistoryEntry { id: number; at: string; actor: string; kind: string; ref: string; summary: string; undoable: boolean }
export interface BackupEntry { id: string; created_at: string; note: string; bytes: number }
export interface StoreData { pricing: PricingRules; site: SiteSettings; coupons: Coupon[]; history: HistoryEntry[]; backups: BackupEntry[]; role: 'owner' | 'staff' }

/** The store's settings, coupons and history, loaded once per visit to a section and again after each change. */
export function useStore(desk: Desk) {
  const [store, setStore] = useState<StoreData | null>(null), [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const result = await desk.send<StoreData>('/api/admin/store', 'GET');
    if (result.ok && result.data.pricing) { setStore(result.data); setFailed(false); } else setFailed(true);
  }, [desk.send]);
  useEffect(() => { void load(); }, [load]);
  return { store, failed, load };
}
const Waiting = ({ failed }: { failed: boolean }) => failed ? <p className="adm-notice" data-bad role="alert">Could not load these settings. Check the connection and refresh.</p> : <div className="adm-wait" role="status" aria-label="Loading"><i /><i /><i /><i /></div>;
const ReadOnly = ({ store }: { store: StoreData }) => store.role === 'staff' ? <p className="adm-notice" role="status">You are signed in with the staff password, so you can look but not change anything here.</p> : null;

const pct = (rate: number) => (rate * 100).toFixed(rate * 100 % 1 ? 1 : 0) + '%';
const FRAME_NAME: Record<CanvasFrame, string> = { stretched: 'Stretched', box: 'Box frame', floater: 'Floater frame' };
const keyOf = (size: CanvasSize, frame: CanvasFrame) => frame === 'stretched' ? size : size + '-' + frame + '-black';
const optionsFor = () => SIZES.flatMap(size => FRAMES.filter(frame => frame === 'stretched' || !STRETCHED_ONLY.includes(size)).map(frame => ({ size, frame, key: keyOf(size, frame) })));
/** What one canvas brings in at a price, never below its minimum. */
const sale = (rules: PricingRules, key: string, list: number, off: number) => {
  const floor = minimumPrice(rules, key, { priceInr: list }), price = Math.max(floor, Math.round(list - off)), m = margin(rules, key, undefined, price);
  return { price, floor, limited: price > list - off, profit: m.profit, rate: m.rate };
};
const tone = (rate: number) => rate < 0 ? 'cancelled' : rate < .2 ? 'pending' : 'delivered';
const Money = ({ value, rate }: { value: number; rate: number }) => <span className="adm-money" data-tone={tone(rate)}>{formatInr(value)}<small>{pct(rate)}</small></span>;
function NumberField({ label, value, onChange, step = 1, min = 0, max, suffix, disabled }: { label: string; value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; suffix?: string; disabled?: boolean }) {
  return <label className="adm-field"><span>{label}</span><span className="adm-num"><input type="number" inputMode="decimal" value={Number.isFinite(value) ? value : ''} step={step} min={min} max={max} disabled={disabled} onChange={e => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />{suffix && <i>{suffix}</i>}</span></label>;
}

// ——— Pricing and margins ———
export function Pricing({ desk }: { desk: Desk }) {
  const { store, failed, load } = useStore(desk);
  const [draft, setDraft] = useState<PricingRules | null>(null), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false);
  useEffect(() => { if (store && !draft) setDraft(store.pricing); }, [store, draft]);
  if (!store || !draft) return <Waiting failed={failed} />;
  const locked = store.role !== 'owner', rules = normalisePricing(draft), live = store.pricing;
  const edit = (change: (d: PricingRules) => void) => setDraft(d => { const next = structuredClone(d!); change(next); return next; });
  const rows = optionsFor().map(o => ({ ...o, before: listedPrice(live, o.key), after: listedPrice(rules, o.key), mrpBefore: listedMrp(live, o.key), mrp: listedMrp(rules, o.key) }));
  const moved = rows.filter(r => r.before !== r.after || r.mrpBefore !== r.mrp).length, changed = JSON.stringify(normalisePricing(live)) !== JSON.stringify(rules);
  const coupons = store.coupons.filter(c => c.active && c.kind === 'percent');
  const publish = async () => {
    setBusy(true);
    const result = await desk.send<{ pricing: PricingRules }>('/api/admin/pricing', 'PUT', { pricing: rules });
    if (result.ok) { desk.say('New prices are live in the store.'); setAsk(false); setDraft(result.data.pricing); await load(); void desk.refresh(); } else desk.say(result.data.error || 'Prices were not saved.', false);
    setBusy(false);
  };
  return <>
    <p className="adm-lead">Every canvas price comes from this list, unless an artwork has its own price for an option. The store shows the MRP crossed out beside the price, with the discount. Changes go live when you publish, with no redeploy. Profit is after making, delivery, packing and payment costs.</p>
    <ReadOnly store={store} />
    <div className="adm-grid-2">
      <Card title="Costs and limits">
        <div className="adm-pair"><NumberField label="Lowest margin a coupon may leave" value={Math.round(draft.minMarginRate * 1000) / 10} step={1} max={90} suffix="%" onChange={n => edit(d => { d.minMarginRate = n / 100; })} disabled={locked} /><NumberField label="Payment fee" value={Math.round(draft.paymentFeeRate * 10000) / 100} step={.01} max={50} suffix="%" onChange={n => edit(d => { d.paymentFeeRate = n / 100; })} disabled={locked} /></div>
        <div className="adm-pair"><NumberField label="Packing per canvas" value={draft.packagingInr} suffix="₹" onChange={n => edit(d => { d.packagingInr = n; })} disabled={locked} /></div>
        <p className="adm-note">Coupons come off the price, on top of the discount from MRP.</p>
      </Card>
      <Card title="Publish">
        <Facts rows={[['Options changing price or MRP', String(moved)], ['Options without a making cost', String(rows.filter(r => !margin(rules, r.key, undefined, r.after).cost.making).length)]]} />
        <div className="adm-ask"><button type="button" className="adm-button" disabled={locked || busy} onClick={() => setDraft(store.pricing)}>Discard changes</button><button type="button" className="adm-button" disabled={locked || busy} onClick={() => edit(d => { d.prices = structuredClone(DEFAULT_PRICING.prices); d.mrp = structuredClone(DEFAULT_PRICING.mrp); })}>Start from the original list</button><button type="button" className="adm-button adm-primary" disabled={locked || busy || !changed} onClick={() => setAsk(true)}>Publish prices</button></div>
      </Card>
    </div>
    <Card title="Prices by size and finish" flush>
      <div className="adm-scroll"><table className="adm-table adm-twin adm-edit"><thead><tr><th>Option</th><th>MRP</th><th>Price</th><th>Discount</th><th>In the store now</th><th>Minimum</th><th>Profit</th>{coupons.map(c => <th key={c.code}>With {c.code}</th>)}</tr></thead>
        <tbody>{rows.map(r => { const at = sale(rules, r.key, r.after, 0), off = percentOff(r.after, r.mrp), known = costKnown(rules, r.key), name = r.size.replace('x', ' × ') + ' ' + FRAME_NAME[r.frame].toLowerCase(); return <tr key={r.key}><th scope="row">{name}</th>
          <td data-label="MRP"><input aria-label={name + ' MRP'} type="number" min={1} value={draft.mrp[r.size][r.frame]} disabled={locked} onChange={e => edit(d => { d.mrp[r.size][r.frame] = Number(e.target.value); })} /></td>
          <td data-label="Price"><input aria-label={name + ' price'} type="number" min={1} value={draft.prices[r.size][r.frame]} disabled={locked} onChange={e => edit(d => { d.prices[r.size][r.frame] = Number(e.target.value); })} /></td>
          <td data-label="Discount">{off ? off + '%' : <span className="adm-muted">None</span>}</td><td data-label="In the store now">{r.before !== r.after ? <b>{formatInr(r.before)}</b> : formatInr(r.before)}</td><td data-label="Minimum">{known ? formatInr(at.floor) : <Chip tone="pending">No cost entered</Chip>}</td><td data-label="Profit">{known ? <Money value={at.profit} rate={at.rate} /> : <span className="adm-muted">Not known yet</span>}</td>
          {coupons.map(c => { const fits = (!c.frames.length || c.frames.includes(r.frame)) && (!c.sizes.length || c.sizes.includes(r.size)); if (!fits && c.allItemsAboveInr === null) return <td key={c.code} data-label={'With ' + c.code} className="adm-muted">Not eligible</td>; const s = sale(rules, r.key, r.after, r.after * c.value / 100); return <td key={c.code} data-label={'With ' + c.code}>{known ? <Money value={s.profit} rate={s.rate} /> : formatInr(s.price)}{!fits && <small className="adm-muted"> above {formatInr(c.allItemsAboveInr!)}</small>}{s.limited && <small className="adm-muted"> held at minimum</small>}</td>; })}
        </tr>; })}</tbody></table></div>
    </Card>
    <Card title="Costs by size" flush>
      <div className="adm-scroll"><table className="adm-table adm-twin adm-edit"><thead><tr><th>Size</th><th>Stretched cost</th><th>Box cost</th><th>Floater cost</th><th>Delivery</th></tr></thead>
        <tbody>{SIZES.map(size => <tr key={size}><th scope="row">{size.replace('x', ' × ')} in</th>
          {(['stretched', 'box', 'floater', 'delivery'] as const).map(part => <td key={part} data-label={part === 'delivery' ? 'Delivery' : FRAME_NAME[part] + ' cost'}><input aria-label={size + ' ' + part + ' cost'} type="number" min={0} value={draft.costs[size][part]} disabled={locked || (part !== 'stretched' && part !== 'delivery' && STRETCHED_ONLY.includes(size))} onChange={e => edit(d => { d.costs[size][part] = Number(e.target.value); })} /></td>)}
        </tr>)}</tbody></table></div>
    </Card>
    {ask && <Sheet kind="ask" title="Publish the new prices?" onClose={() => setAsk(false)} busy={busy}><div className="adm-sheet-body"><p>{plural(moved, 'option')} will change price or MRP on the store straight away. Orders already placed keep the price they were paid at. You can undo this from History.</p><div className="adm-ask"><button type="button" className="adm-button" disabled={busy} onClick={() => setAsk(false)}>Not yet</button><button type="button" className="adm-button adm-primary" disabled={busy} aria-busy={busy} onClick={() => void publish()}>{busy ? 'Publishing' : 'Publish'}</button></div></div></Sheet>}
  </>;
}

// ——— Coupons ———
const BLANK: Coupon = { code: '', title: '', active: true, listed: true, kind: 'percent', value: 10, frames: [], sizes: [], productIds: [], minSpendInr: 0, allItemsAboveInr: null, maxDiscountInr: null, usageLimit: null, used: 0, startsAt: null, expiresAt: null };
const reach = (c: Coupon, products: Product[]) => [c.frames.length ? c.frames.map(f => FRAME_NAME[f].toLowerCase()).join(', ') : 'every finish', c.sizes.length ? c.sizes.join(', ') : '', c.productIds.length ? plural(c.productIds.length, 'artwork') + ' (' + c.productIds.map(id => products.find(p => p.id === id)?.title ?? id).slice(0, 3).join(', ') + ')' : '', c.allItemsAboveInr !== null ? 'everything above ' + formatInr(c.allItemsAboveInr) : '', c.minSpendInr ? 'bag from ' + formatInr(c.minSpendInr) : ''].filter(Boolean).join(' · ');
const state = (c: Coupon) => { const now = Date.now(); return !c.active ? ['cancelled', 'Off'] : c.expiresAt && Date.parse(c.expiresAt) < now ? ['cancelled', 'Expired'] : c.startsAt && Date.parse(c.startsAt) > now ? ['pending', 'Scheduled'] : c.usageLimit !== null && c.used >= c.usageLimit ? ['cancelled', 'Used up'] : ['delivered', c.listed ? 'Live' : 'Live, hidden']; };

export function Coupons({ desk }: { desk: Desk }) {
  const { store, failed, load } = useStore(desk);
  const [editing, setEditing] = useState<{ coupon: Coupon; original?: string } | null>(null), [busy, setBusy] = useState(false), [asked, setAsked] = useState<Coupon | null>(null);
  if (!store) return <Waiting failed={failed} />;
  const locked = store.role !== 'owner', products = desk.data.products;
  const save = async (coupon: Coupon, original?: string) => {
    setBusy(true);
    const result = await desk.send(original ? '/api/admin/coupons/' + encodeURIComponent(original) : '/api/admin/coupons', original ? 'PUT' : 'POST', { coupon });
    if (result.ok) { desk.say(coupon.code + ' saved. It applies at checkout straight away.'); setEditing(null); await load(); } else desk.say(result.data.error || 'The coupon was not saved.', false);
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    const result = await desk.send('/api/admin/coupons/' + encodeURIComponent(asked!.code), 'DELETE');
    if (result.ok) { desk.say(asked!.code + ' deleted.'); setAsked(null); await load(); } else desk.say(result.data.error || 'The coupon was not deleted.', false);
    setBusy(false);
  };
  return <>
    <p className="adm-lead">Codes customers can use at checkout. Listed codes are offered to every shopper, and the best one is chosen for them; hidden codes work only when typed. One code per order. A code comes off the price in the store, on top of the discount from MRP that is already in it. No coupon takes an item below its minimum price.</p>
    <ReadOnly store={store} />
    <div className="adm-bar"><span /><button type="button" className="adm-button adm-primary" disabled={locked} onClick={() => setEditing({ coupon: { ...BLANK } })}><Plus size={16} aria-hidden="true" />New coupon</button></div>
    <div className="adm-card" data-flush>{store.coupons.length ? <div className="adm-scroll"><table className="adm-table"><thead><tr><th>Code</th><th>Discount</th><th>Applies to</th><th>Status</th><th>Used</th><th>Ends</th><th /></tr></thead>
      <tbody>{store.coupons.map(c => { const [t, label] = state(c); return <tr key={c.code}><td data-head><b>{c.code}</b><br /><small className="adm-muted">{c.title}</small></td><td data-label="Discount">{c.kind === 'percent' ? c.value + '%' : formatInr(c.value)}{c.maxDiscountInr !== null && <small className="adm-muted"> up to {formatInr(c.maxDiscountInr)}</small>}</td><td data-label="Applies to">{reach(c, products)}</td><td data-label="Status"><Chip tone={t}>{label}</Chip></td><td data-label="Used">{c.used}{c.usageLimit !== null && ' of ' + c.usageLimit}</td><td data-label="Ends">{c.expiresAt ? moment(c.expiresAt) : 'No end date'}</td>
        <td className="adm-actions"><button type="button" className="adm-button" disabled={locked || busy} onClick={() => void save({ ...c, active: !c.active }, c.code)}>{c.active ? 'Turn off' : 'Turn on'}</button><button type="button" className="adm-icon" aria-label={'Edit ' + c.code} disabled={locked} onClick={() => setEditing({ coupon: { ...c }, original: c.code })}><Pencil size={16} aria-hidden="true" /></button><button type="button" className="adm-icon" aria-label={'Delete ' + c.code} disabled={locked} onClick={() => setAsked(c)}><Trash2 size={16} aria-hidden="true" /></button></td></tr>; })}</tbody></table></div> : <Empty>No coupons yet.</Empty>}</div>
    {editing && <CouponSheet coupon={editing.coupon} original={editing.original} products={products} pricing={store.pricing} busy={busy} onClose={() => setEditing(null)} onSave={c => void save(c, editing.original)} />}
    {asked && <Sheet kind="ask" title={'Delete ' + asked.code + '?'} onClose={() => setAsked(null)} busy={busy}><div className="adm-sheet-body"><p>It stops working straight away. Orders that used it keep their discount. To pause it instead, turn it off.</p><div className="adm-ask"><button type="button" className="adm-button" disabled={busy} onClick={() => setAsked(null)}>Keep it</button><HoldButton action="delete" busy={busy} confirm={remove} /></div></div></Sheet>}
  </>;
}

const local = (iso: string | null) => iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
function CouponSheet({ coupon, original, products, pricing, busy, onClose, onSave }: { coupon: Coupon; original?: string; products: Product[]; pricing: PricingRules; busy: boolean; onClose: () => void; onSave: (c: Coupon) => void }) {
  const [c, setC] = useState(coupon), set = <K extends keyof Coupon>(key: K, value: Coupon[K]) => setC(x => ({ ...x, [key]: value }));
  const toggle = <T extends string>(list: T[], item: T) => list.includes(item) ? list.filter(x => x !== item) : [...list, item];
  const optional = (v: string) => v === '' ? null : Math.max(0, Math.round(Number(v)));
  const impact = optionsFor().filter(o => (!c.frames.length || c.frames.includes(o.frame)) && (!c.sizes.length || c.sizes.includes(o.size))).map(o => {
    const list = listedPrice(pricing, o.key), off = Math.min(c.kind === 'percent' ? list * c.value / 100 : c.value, c.maxDiscountInr ?? Infinity), before = sale(pricing, o.key, list, 0), after = sale(pricing, o.key, list, off);
    return { ...o, list, before, after };
  });
  return <Sheet kind="form" title={original ? 'Edit ' + original : 'New coupon'} onClose={onClose} busy={busy}>
    <form className="adm-sheet-body" onSubmit={e => { e.preventDefault(); onSave(c); }}>
      <div className="adm-pair"><label className="adm-field"><span>Code</span><input required value={c.code} onChange={e => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} maxLength={32} placeholder="NEWYEAR10" /></label><label className="adm-field"><span>Shown to customers as</span><input value={c.title} onChange={e => set('title', e.target.value)} maxLength={80} placeholder="10% off every canvas" /></label></div>
      <div className="adm-pair"><label className="adm-field"><span>Type</span><select value={c.kind} onChange={e => set('kind', e.target.value as Coupon['kind'])}><option value="percent">Percent off</option><option value="fixed">Rupees off</option></select></label><NumberField label={c.kind === 'percent' ? 'Percent off' : 'Rupees off'} value={c.value} max={c.kind === 'percent' ? 90 : undefined} onChange={n => set('value', n)} /></div>
      <fieldset className="adm-checks"><legend>Finishes (none ticked means all)</legend>{FRAMES.map(f => <label key={f}><input type="checkbox" checked={c.frames.includes(f)} onChange={() => set('frames', toggle(c.frames, f))} />{FRAME_NAME[f]}</label>)}</fieldset>
      <fieldset className="adm-checks"><legend>Sizes (none ticked means all)</legend>{SIZES.map(s => <label key={s}><input type="checkbox" checked={c.sizes.includes(s)} onChange={() => set('sizes', toggle(c.sizes, s))} />{s.replace('x', '×')}</label>)}</fieldset>
      <details className="adm-more"><summary>Only some artworks{c.productIds.length ? ' (' + c.productIds.length + ')' : ''}</summary><fieldset className="adm-checks adm-checks-long">{products.filter(p => p.status !== 'archived').map(p => <label key={p.id}><input type="checkbox" checked={c.productIds.includes(p.id)} onChange={() => set('productIds', toggle(c.productIds, p.id))} />{p.title}</label>)}</fieldset></details>
      <div className="adm-pair"><label className="adm-field"><span>Bag must come to at least (₹)</span><input type="number" min={0} value={c.minSpendInr || ''} onChange={e => set('minSpendInr', optional(e.target.value) ?? 0)} /></label><label className="adm-field"><span>Every item qualifies from a bag of (₹)</span><input type="number" min={0} value={c.allItemsAboveInr ?? ''} onChange={e => set('allItemsAboveInr', optional(e.target.value))} placeholder="Off" /></label></div>
      <div className="adm-pair"><label className="adm-field"><span>Most off one order (₹)</span><input type="number" min={0} value={c.maxDiscountInr ?? ''} onChange={e => set('maxDiscountInr', optional(e.target.value))} placeholder="No limit" /></label><label className="adm-field"><span>How many orders may use it</span><input type="number" min={0} value={c.usageLimit ?? ''} onChange={e => set('usageLimit', optional(e.target.value))} placeholder="No limit" /></label></div>
      <div className="adm-pair"><label className="adm-field"><span>Starts</span><input type="datetime-local" value={local(c.startsAt)} onChange={e => set('startsAt', e.target.value ? new Date(e.target.value).toISOString() : null)} /></label><label className="adm-field"><span>Ends</span><input type="datetime-local" value={local(c.expiresAt)} onChange={e => set('expiresAt', e.target.value ? new Date(e.target.value).toISOString() : null)} /></label></div>
      <fieldset className="adm-checks"><legend>Availability</legend><label><input type="checkbox" checked={c.active} onChange={e => set('active', e.target.checked)} />On</label><label><input type="checkbox" checked={c.listed} onChange={e => set('listed', e.target.checked)} />Offer it to every shopper at checkout</label></fieldset>
      <h3 className="adm-sub">What it does to each option</h3>
      {impact.length ? <div className="adm-scroll"><table className="adm-table adm-twin adm-tight"><thead><tr><th>Option</th><th>List</th><th>Customer pays</th><th>Profit before</th><th>Profit after</th></tr></thead><tbody>{impact.map(r => <tr key={r.key}><th scope="row">{r.size} {FRAME_NAME[r.frame].toLowerCase()}</th><td>{formatInr(r.list)}</td><td>{formatInr(r.after.price)}{r.after.limited && <small className="adm-muted"> minimum</small>}</td><td><Money value={r.before.profit} rate={r.before.rate} /></td><td><Money value={r.after.profit} rate={r.after.rate} /></td></tr>)}</tbody></table></div> : <Empty>No option matches these choices.</Empty>}
      <p className="adm-note">Artworks with their own price or cost can differ a little. The server checks every order against these rules again before taking payment.</p>
      <div className="adm-ask"><button type="button" className="adm-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="adm-button adm-primary" disabled={busy} aria-busy={busy}>{busy ? 'Saving' : 'Save coupon'}</button></div>
    </form>
  </Sheet>;
}

// ——— Website content ———
const lines = (text: string) => text.split('\n').map(l => l.trim()).filter(Boolean);
const sectionsToText = (sections: { heading: string; paragraphs: string[]; bullets?: string[] }[]) => sections.map(s => '## ' + s.heading + '\n' + [...s.paragraphs, ...(s.bullets ?? []).map(b => '- ' + b)].join('\n\n')).join('\n\n');
const textToSections = (text: string) => text.split(/^## /m).map(block => block.trim()).filter(Boolean).map(block => { const [heading, ...rest] = block.split('\n'); const parts = rest.join('\n').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean); return { heading: heading.trim(), paragraphs: parts.filter(p => !p.startsWith('- ')), bullets: parts.filter(p => p.startsWith('- ')).flatMap(p => p.split('\n').map(b => b.replace(/^-\s*/, '').trim())) }; });

/** Declared out here so that typing never swaps the input for a new one. */
const T = ({ label, value, onChange, max = 200, area, locked }: { label: string; value: string; onChange: (v: string) => void; max?: number; area?: number; locked: boolean }) => <label className="adm-field"><span>{label}</span>{area ? <textarea rows={area} value={value} maxLength={max * 20} disabled={locked} onChange={e => onChange(e.target.value)} /> : <input value={value} maxLength={max} disabled={locked} onChange={e => onChange(e.target.value)} />}</label>;
const Check = ({ label, value, onChange, locked }: { label: string; value: boolean; onChange: (v: boolean) => void; locked: boolean }) => <label className="adm-check"><input type="checkbox" checked={value} disabled={locked} onChange={e => onChange(e.target.checked)} />{label}</label>;

export function Website({ desk }: { desk: Desk }) {
  const { store, failed, load } = useStore(desk);
  const [site, setSite] = useState<SiteSettings | null>(null), [tab, setTab] = useState<'home' | 'contact' | 'order' | 'collections' | 'pages' | 'faq' | 'seo'>('home'), [busy, setBusy] = useState(false);
  useEffect(() => { if (store && !site) setSite(store.site); }, [store, site]);
  if (!store || !site) return <Waiting failed={failed} />;
  const locked = store.role !== 'owner';
  const edit = (change: (s: SiteSettings) => void) => setSite(s => { const next = structuredClone(s!); change(next); return next; });
  const dirty = JSON.stringify(site) !== JSON.stringify(store.site);
  const publish = async () => {
    setBusy(true);
    const result = await desk.send<{ site: SiteSettings }>('/api/admin/site', 'PUT', { site });
    if (result.ok) { desk.say('The website is updated.'); setSite(result.data.site); await load(); } else desk.say(result.data.error || 'Changes were not saved.', false);
    setBusy(false);
  };
  const products = desk.data.products.filter(p => p.status === 'active');
  const order = [...site.productOrder.filter(id => products.some(p => p.id === id)), ...products.filter(p => !site.productOrder.includes(p.id)).map(p => p.id)];
  const move = (i: number, by: number) => edit(s => { const list = [...order]; const [item] = list.splice(i, 1); list.splice(i + by, 0, item); s.productOrder = list; });
  let body: ReactNode;
  if (tab === 'home') body = <div className="adm-grid-2">
    <Card title="Offer bar"><Check locked={locked} label="Show the moving offer bar" value={site.announcement.active} onChange={v => edit(s => { s.announcement.active = v; })} /><T locked={locked} label="Messages, one per line" area={5} value={site.announcement.messages.join('\n')} onChange={v => edit(s => { s.announcement.messages = lines(v); })} max={90} /></Card>
    <Card title="Home page opening"><div className="adm-pair"><T locked={locked} label="First line" value={site.hero.line1} onChange={v => edit(s => { s.hero.line1 = v; })} max={40} /><T locked={locked} label="Second line" value={site.hero.line2} onChange={v => edit(s => { s.hero.line2 = v; })} max={40} /></div><T locked={locked} label="Line under it" value={site.hero.subline} onChange={v => edit(s => { s.hero.subline = v; })} max={160} /><div className="adm-pair"><T locked={locked} label="Main button" value={site.hero.primaryCta} onChange={v => edit(s => { s.hero.primaryCta = v; })} max={30} /><T locked={locked} label="Second button" value={site.hero.secondaryCta} onChange={v => edit(s => { s.hero.secondaryCta = v; })} max={30} /></div></Card>
    <Card title="Home page sections"><T locked={locked} label="Best sellers title" value={site.home.bestsellersTitle} onChange={v => edit(s => { s.home.bestsellersTitle = v; })} max={40} />
      <div className="adm-pair">{[['gods', 'Gods'], ['divine', 'Divine art'], ['zodiac', 'Zodiac'], ['nature', 'Nature'], ['modern', 'Modern art']].map(([key, name]) => <T locked={locked} key={key} label={name + ' wall title'} value={site.home.rails[key] ?? ''} onChange={v => edit(s => { if (v.trim()) s.home.rails[key] = v; else delete s.home.rails[key]; })} max={40} />)}</div>
      <Check locked={locked} label="Show the collection walls" value={site.home.showRails} onChange={v => edit(s => { s.home.showRails = v; })} /><Check locked={locked} label="Show the room" value={site.home.showRoom} onChange={v => edit(s => { s.home.showRoom = v; })} /><Check locked={locked} label="Show reviews" value={site.home.showReviews} onChange={v => edit(s => { s.home.showReviews = v; })} /></Card>
    <Card title="Main menu"><T locked={locked} label="One link per line: Label | /address. Empty keeps the standard menu." area={6} value={site.navigation.map(n => n.label + ' | ' + n.path).join('\n')} onChange={v => edit(s => { s.navigation = lines(v).map(l => { const [label, path] = l.split('|').map(x => x.trim()); return { label: label ?? '', path: path ?? '' }; }); })} /></Card>
  </div>;
  else if (tab === 'contact') body = <div className="adm-grid-2">
    <Card title="Contact"><T locked={locked} label="Email" value={site.contact.email} onChange={v => edit(s => { s.contact.email = v; })} /><div className="adm-pair"><T locked={locked} label="Phone" value={site.contact.phone} onChange={v => edit(s => { s.contact.phone = v; })} max={20} /><T locked={locked} label="WhatsApp" value={site.contact.whatsapp} onChange={v => edit(s => { s.contact.whatsapp = v; })} max={20} /></div><T locked={locked} label="Instagram address" value={site.contact.instagram} onChange={v => edit(s => { s.contact.instagram = v; })} /><T locked={locked} label="Support hours" value={site.contact.hours} onChange={v => edit(s => { s.contact.hours = v; })} /></Card>
    <Card title="Footer and delivery"><T locked={locked} label="Footer line" value={site.footer.note} onChange={v => edit(s => { s.footer.note = v; })} max={300} /><div className="adm-pair"><NumberField label="Delivery charge per order" suffix="₹" value={site.shipping.chargeInr} disabled={locked} onChange={n => edit(s => { s.shipping.chargeInr = n; })} /><NumberField label="Free delivery from" suffix="₹" value={site.shipping.freeAboveInr} disabled={locked} onChange={n => edit(s => { s.shipping.freeAboveInr = n; })} /></div><p className="adm-note">A charge of 0 keeps delivery included on every order, as now. Free delivery from 0 means always free.</p></Card>
  </div>;
  else if (tab === 'order') body = <Card title="Order of artworks in the shop" flush><ol className="adm-order">{order.map((id, i) => { const p = products.find(x => x.id === id)!; return <li key={id}><span>{i + 1}</span><b>{p.title}</b><button type="button" className="adm-icon" aria-label={'Move ' + p.title + ' up'} disabled={locked || i === 0} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden="true" /></button><button type="button" className="adm-icon" aria-label={'Move ' + p.title + ' down'} disabled={locked || i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden="true" /></button></li>; })}</ol></Card>;
  else if (tab === 'collections') body = <div className="adm-stack">{COLLECTIONS.concat([]).map(c => c.slug).concat(Object.keys(site.collections).filter(slug => !COLLECTIONS.some(c => c.slug === slug))).filter((v, i, a) => a.indexOf(v) === i).map(slug => { const written = COLLECTIONS.find(c => c.slug === slug), change = site.collections[slug] ?? {}, upd = (fn: (x: NonNullable<SiteSettings['collections'][string]>) => void) => edit(s => { const x = { ...(s.collections[slug] ?? {}) }; fn(x); s.collections[slug] = x; });
    const works = change.works ?? written?.works ?? [];
    return <Card key={slug} title={change.name || written?.name || slug}><Check locked={locked} label="Hide this page" value={Boolean(change.hidden)} onChange={v => upd(x => { if (v) x.hidden = true; else delete x.hidden; })} /><div className="adm-pair"><T locked={locked} label="Name" value={change.name ?? ''} onChange={v => upd(x => { x.name = v; })} max={80} /><T locked={locked} label="Search title" value={change.seoTitle ?? ''} onChange={v => upd(x => { x.seoTitle = v; })} max={70} /></div><T locked={locked} label="Introduction (empty keeps the written one)" area={3} value={change.intro ?? ''} onChange={v => upd(x => { x.intro = v; })} max={1500} /><T locked={locked} label="Search description" value={change.seoDescription ?? ''} onChange={v => upd(x => { x.seoDescription = v; })} max={170} />
      <details className="adm-more"><summary>Artworks on this page ({works.length})</summary><fieldset className="adm-checks adm-checks-long">{products.map(p => <label key={p.id}><input type="checkbox" disabled={locked} checked={works.includes(p.slug)} onChange={e => upd(x => { x.works = e.target.checked ? [...works, p.slug] : works.filter(w => w !== p.slug); })} />{p.title}</label>)}</fieldset></details></Card>; })}</div>;
  else if (tab === 'pages') body = <div className="adm-stack">{Object.values(INFO_PAGES).filter(p => p.slug !== 'faq').map(page => { const change = site.pages[page.slug] ?? {}, upd = (fn: (x: SiteSettings['pages'][string]) => void) => edit(s => { const x = { ...(s.pages[page.slug] ?? {}) }; fn(x); s.pages[page.slug] = x; });
    return <Card key={page.slug} title={page.navLabel}><div className="adm-pair"><T locked={locked} label="Title" value={change.title ?? ''} onChange={v => upd(x => { x.title = v || undefined; })} max={120} /><T locked={locked} label="Summary" value={change.subtitle ?? ''} onChange={v => upd(x => { x.subtitle = v || undefined; })} max={300} /></div>
      <details className="adm-more"><summary>Page text{change.sections ? ' (changed)' : ''}</summary><p className="adm-note">Start each section with ## and its heading. Leave a blank line between paragraphs, and start list items with -.</p><textarea className="adm-long" rows={14} disabled={locked} defaultValue={sectionsToText(change.sections ?? page.sections)} onBlur={e => { const next = textToSections(e.target.value); upd(x => { x.sections = JSON.stringify(next) === JSON.stringify(textToSections(sectionsToText(page.sections))) ? undefined : next; }); }} />{change.sections && <button type="button" className="adm-button" disabled={locked} onClick={() => upd(x => { x.sections = undefined; })}>Go back to the written text</button>}</details></Card>; })}</div>;
  else if (tab === 'faq') body = <Card title="Questions and answers">{site.faqs === null ? <><p className="adm-note">The store shows its written questions and answers. Start editing to change them.</p><button type="button" className="adm-button" disabled={locked} onClick={() => edit(s => { s.faqs = [{ question: '', answer: '' }]; })}>Edit the questions</button></> : <>
    {site.faqs.map((f, i) => <div key={i} className="adm-faq"><T locked={locked} label={'Question ' + (i + 1)} value={f.question} onChange={v => edit(s => { s.faqs![i].question = v; })} max={200} /><T locked={locked} label="Answer" area={3} value={f.answer} onChange={v => edit(s => { s.faqs![i].answer = v; })} max={1500} /><button type="button" className="adm-link" disabled={locked} onClick={() => edit(s => { s.faqs!.splice(i, 1); })}>Remove</button></div>)}
    <div className="adm-ask"><button type="button" className="adm-button" disabled={locked} onClick={() => edit(s => { s.faqs = null; })}>Go back to the written questions</button><button type="button" className="adm-button" disabled={locked} onClick={() => edit(s => { s.faqs!.push({ question: '', answer: '' }); })}><Plus size={16} aria-hidden="true" />Add a question</button></div></>}</Card>;
  else body = <Card title="Search titles and descriptions"><p className="adm-note">Set a page’s title and description for search engines by its address, such as / or /shop or /collections/god-paintings. Empty fields keep the written ones.</p>
    {Object.entries(site.seo).map(([path, v]) => <div key={path} className="adm-faq"><b>{path}</b><div className="adm-pair"><T locked={locked} label="Title" value={v.title ?? ''} onChange={x => edit(s => { s.seo[path] = { ...s.seo[path], title: x }; })} max={70} /><T locked={locked} label="Description" value={v.description ?? ''} onChange={x => edit(s => { s.seo[path] = { ...s.seo[path], description: x }; })} max={170} /></div><button type="button" className="adm-link" disabled={locked} onClick={() => edit(s => { delete s.seo[path]; })}>Remove</button></div>)}
    <form className="adm-inline" onSubmit={e => { e.preventDefault(); const input = (e.currentTarget.elements.namedItem('path') as HTMLInputElement); const path = input.value.trim().toLowerCase(); if (/^\/[a-z0-9\-/]*$/.test(path)) { edit(s => { s.seo[path] = s.seo[path] ?? { title: '' }; }); input.value = ''; } else desk.say('Addresses start with / and use letters, numbers and dashes.', false); }}><input name="path" placeholder="/collections/god-paintings" aria-label="Page address" disabled={locked} /><button type="submit" className="adm-button" disabled={locked}>Add a page</button></form></Card>;
  return <>
    <p className="adm-lead">What the store says and shows. Publish to put changes live, with no redeploy. Every publish is kept in History, so it can be undone.</p>
    <ReadOnly store={store} />
    <div className="adm-bar"><Tabs label="Website" value={tab} onChange={setTab} options={[{ id: 'home', label: 'Home and menu' }, { id: 'contact', label: 'Contact and delivery' }, { id: 'order', label: 'Shop order' }, { id: 'collections', label: 'Collections' }, { id: 'pages', label: 'Policies and pages' }, { id: 'faq', label: 'FAQ' }, { id: 'seo', label: 'Search' }]} />
      <span className="adm-push" /><button type="button" className="adm-button" disabled={!dirty || busy} onClick={() => setSite(store.site)}>Discard</button><button type="button" className="adm-button adm-primary" disabled={locked || !dirty || busy} aria-busy={busy} onClick={() => void publish()}>{busy ? 'Publishing' : 'Publish changes'}</button></div>
    {body}
  </>;
}

// ——— History and backups ———
const KIND: Record<string, string> = { product: 'Artwork', coupon: 'Coupon', pricing: 'Prices', site: 'Website', restore: 'Restore', import: 'Import' };
export function History({ desk }: { desk: Desk }) {
  const { store, failed, load } = useStore(desk);
  const [busy, setBusy] = useState(false), [asked, setAsked] = useState<BackupEntry | null>(null), file = useRef<HTMLInputElement>(null);
  if (!store) return <Waiting failed={failed} />;
  const locked = store.role !== 'owner';
  const act = async (path: string, done: string, body?: unknown) => {
    setBusy(true);
    const result = await desk.send(path, 'POST', body);
    if (result.ok) { desk.say(done); await load(); void desk.refresh(); } else desk.say(result.data.error || 'That did not work.', false);
    setBusy(false);
    return result.ok;
  };
  const download = async (b: BackupEntry) => {
    const result = await desk.send('/api/admin/backups/' + encodeURIComponent(b.id), 'GET');
    if (!result.ok) { desk.say(result.data.error || 'Could not download the backup.', false); return; }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(result.data)], { type: 'application/json' }));
    link.download = 'bagabay-backup-' + b.created_at.slice(0, 10) + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };
  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    void chosen.text().then(text => { let data: unknown; try { data = JSON.parse(text); } catch { desk.say('That file is not a backup.', false); return; } void act('/api/admin/backups/upload', 'The backup was restored. The state before it was saved as a backup too.', { backup: data }); });
  };
  return <>
    <p className="adm-lead">Every change to artworks, prices, coupons and the website, newest first. Undo puts back what was there before that change. Orders are never changed by undo or restore.</p>
    <ReadOnly store={store} />
    <div className="adm-grid-2 adm-grid-wide">
      <Card title="Changes" flush>{store.history.length ? <ul className="adm-list">{store.history.map(h => <li key={h.id}><span><b>{h.summary}</b><small>{KIND[h.kind] ?? h.kind} · {h.actor} · {moment(h.at)}</small></span>{h.undoable && <button type="button" className="adm-button" disabled={locked || busy} onClick={() => void act('/api/admin/history/' + h.id + '/undo', 'Undone.')}><RotateCcw size={15} aria-hidden="true" />Undo</button>}</li>)}</ul> : <Empty>No changes yet.</Empty>}</Card>
      <Card title="Backups" aside={<button type="button" className="adm-button" disabled={locked || busy} onClick={() => void act('/api/admin/backups', 'Backup saved.')}>Back up now</button>}>
        <p className="adm-note">The store backs itself up once a day and before every import or restore, and keeps the latest 40. A backup holds the artworks, prices, coupons and website content.</p>
        {store.backups.length ? <ul className="adm-list">{store.backups.map(b => <li key={b.id}><span><b>{b.note || 'Backup'}</b><small>{moment(b.created_at)} · {Math.max(1, Math.round(b.bytes / 1024))} KB</small></span><button type="button" className="adm-icon" aria-label={'Download the backup from ' + moment(b.created_at)} onClick={() => void download(b)}><Download size={16} aria-hidden="true" /></button><button type="button" className="adm-button" disabled={locked || busy} onClick={() => setAsked(b)}>Restore</button></li>)}</ul> : <Empty>No backups yet.</Empty>}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={upload} /><button type="button" className="adm-button" disabled={locked || busy} onClick={() => file.current?.click()}><Upload size={16} aria-hidden="true" />Restore from a file</button>
      </Card>
    </div>
    {asked && <Sheet kind="ask" title="Restore this backup?" onClose={() => setAsked(null)} busy={busy}><div className="adm-sheet-body"><p>Artworks, prices, coupons and website content go back to how they were on {moment(asked.created_at)}. The current state is backed up first, so this can be reversed.</p><div className="adm-ask"><button type="button" className="adm-button" disabled={busy} onClick={() => setAsked(null)}>Cancel</button><HoldButton action="restore" busy={busy} confirm={() => void act('/api/admin/backups/' + encodeURIComponent(asked.id) + '/restore', 'Restored.').then(ok => { if (ok) setAsked(null); })} /></div></div></Sheet>}
  </>;
}

/** Totals for the Settings page. */
export function useOffersSummary(desk: Desk) {
  const { store } = useStore(desk);
  return useMemo(() => store?.coupons.filter(c => c.active).map(c => [c.code, c.title] as [string, string]) ?? [], [store]);
}
