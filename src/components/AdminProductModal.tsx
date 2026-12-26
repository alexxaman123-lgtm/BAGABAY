import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Trash2, Upload } from 'lucide-react';
import { Sheet, Thumb } from '../admin/ui';
import type { CanvasFamily, GalleryImage, Product, ZodiacCategory } from '../types/commerce';
import { makeCanvasVariants } from '../catalog/canvasOptions';
import { DEFAULT_PRICING, defaultSku, listedPrice, margin, minimumPrice, normalisePricing, type PricingRules } from '../catalog/pricing';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';

const FINISH_NAMES: Record<NonNullable<GalleryImage['finish']>, string> = { stretched: 'Stretched', 'box-black': 'Black box frame', 'box-gold': 'Gold box frame', 'box-white': 'White box frame', 'floater-black': 'Black floater', 'floater-gold': 'Gold floater', 'floater-white': 'White floater' };
const VIEWS = [['studioAngleUrl', 'Side view'], ['studioCloseupUrl', 'Close-up'], ['roomMockupUrl', 'Room'], ['roomMockup2Url', 'Second room']] as const;
type ViewKey = typeof VIEWS[number][0];

/** Mounted while it is open. */
interface AdminProductModalProps {
  editingProduct: Product | null;
  token: string;
  onClose: () => void;
  onSaved: () => void;
}

const CATEGORIES: ZodiacCategory[] = [
  'Astrological Artworks',
  'Religious Artworks',
  'God Artworks',
  'Nature Artworks',
  'Modern Artworks',
  'Love Artworks',
];

const STUDIO_SLOT_PRESETS = [
  { label: 'Astrology Slot', url: 'slot:astrology-navagraha' },
  { label: 'Religious Slot', url: 'slot:religious-shri-yantra' },
  { label: 'God Artwork Slot', url: 'slot:god-ganesha' },
];

const text = (n: number | undefined) => n === undefined ? '' : String(n);
function editVariants(variants: Product['variants']) {
  return Object.fromEntries(Object.values(variants).map(v => [v.size, {
    priceInr: String(v.priceInr), qikinkSku: v.qikinkSku, inStock: v.inStock, customPriceInr: text(v.customPriceInr), minPriceInr: text(v.minPriceInr), costInr: text(v.costInr),
    sku: v.sku ?? '', supplierSku: v.supplierSku ?? '', fulfillmentProvider: (v.fulfillmentProvider ?? 'qikink') as 'qikink' | 'supplier',
  }]));
}
/** Uploads one picture to the store's image storage. Resolves its address or a message. */
async function uploadPicture(file: File, token: string): Promise<{ url?: string; error?: string }> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return { error: 'Please choose a PNG, JPG, or WEBP file.' };
  if (file.size > 6 * 1024 * 1024) return { error: 'Image file must be under 6 MB.' };
  const dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); }).catch(() => '');
  if (!dataUrl) return { error: 'Could not read the selected image file.' };
  try {
    const res = await fetch('/api/admin/upload', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ dataUrl }) });
    const data = (await res.json()) as { url?: string; error?: string };
    return res.ok && data.url ? { url: data.url } : { error: data.error || 'Could not upload the image.' };
  } catch { return { error: 'Network error while uploading.' }; }
}

export function AdminProductModal({
  editingProduct,
  token,
  onClose,
  onSaved,
}: AdminProductModalProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [zodiacSign, setZodiacSign] = useState('');
  const [category, setCategory] = useState<ZodiacCategory>('Astrological Artworks');
  const [status, setStatus] = useState<Product['status']>('active');
  const [isFeatured, setIsFeatured] = useState(true);
  const [views, setViews] = useState<Record<ViewKey, string>>({ studioAngleUrl: '', studioCloseupUrl: '', roomMockupUrl: '', roomMockup2Url: '' });
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [rules, setRules] = useState<PricingRules>(DEFAULT_PRICING);
  const [busyPicture, setBusyPicture] = useState('');
  const pictureInput = useRef<HTMLInputElement | null>(null), pictureTarget = useRef<{ view?: ViewKey; index?: number } | null>(null);
  const [isInHouseExclusive, setIsInHouseExclusive] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isHotSelling, setIsHotSelling] = useState(false);
  const [imageUrl, setImageUrl] = useState(STUDIO_SLOT_PRESETS[0].url);
  const [description, setDescription] = useState('');
  const [family, setFamily] = useState<CanvasFamily | undefined>('portrait');
  const [variants, setVariants] = useState(() => editVariants(makeCanvasVariants('portrait')));
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Once only: the dashboard reloads every few seconds and must not undo what is being typed.
  useEffect(() => {
    setError(null);
    if (editingProduct) {
      setTitle(editingProduct.title);
      setSubtitle(editingProduct.subtitle);
      setZodiacSign(editingProduct.zodiacSign);
      setCategory(editingProduct.category);
      setStatus(editingProduct.status);
      setIsInHouseExclusive(editingProduct.isInHouseExclusive);
      setIsBestSeller(Boolean(editingProduct.isBestSeller));
      setIsHotSelling(Boolean(editingProduct.isHotSelling));
      setImageUrl(editingProduct.imageUrl);
      setDescription(editingProduct.description);
      setFamily(editingProduct.canvasFamily);
      setVariants(editVariants(editingProduct.variants));
      setIsFeatured(editingProduct.isFeatured !== false);
      setViews({ studioAngleUrl: editingProduct.studioAngleUrl ?? '', studioCloseupUrl: editingProduct.studioCloseupUrl ?? '', roomMockupUrl: editingProduct.roomMockupUrl ?? '', roomMockup2Url: editingProduct.roomMockup2Url ?? '' });
      setGallery(editingProduct.gallery ?? []);
    } else {
      setTitle('');
      setSubtitle('');
      setZodiacSign('');
      setCategory('Astrological Artworks');
      setStatus('active');
      setIsInHouseExclusive(true);
      setIsBestSeller(false);
      setIsHotSelling(false);
      setImageUrl(STUDIO_SLOT_PRESETS[0].url);
      setDescription('');
      setFamily('portrait');
      setVariants(editVariants(makeCanvasVariants('portrait')));
    }
    // The price list, for the listed prices and margins shown next to each option.
    void fetch('/api/admin/store', { headers: { Authorization: 'Bearer ' + token } }).then(r => r.ok ? r.json() : null).then((d: { pricing?: unknown } | null) => { if (d?.pricing) setRules(normalisePricing(d.pricing)); }).catch(() => {});
  }, []);

  /** Uploads a picture into a view slot, into a gallery place, or as a new gallery picture. */
  const pickPicture = (target: { view?: ViewKey; index?: number }) => { pictureTarget.current = target; pictureInput.current?.click(); };
  const placePicture = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0], target = pictureTarget.current;
    event.target.value = '';
    if (!chosen || !target) return;
    setBusyPicture(target.view ?? 'gallery'); setError(null);
    const result = await uploadPicture(chosen, token);
    setBusyPicture('');
    if (!result.url) { setError(result.error ?? 'Could not upload the image.'); return; }
    if (target.view) setViews(v => ({ ...v, [target.view!]: result.url! }));
    else if (target.index !== undefined) setGallery(g => g.map((item, i) => i === target.index ? { ...item, url: result.url! } : item));
    else setGallery(g => [...g, { url: result.url! }]);
  };
  const moveGallery = (i: number, by: number) => setGallery(g => { const list = [...g]; const [item] = list.splice(i, 1); list.splice(i + by, 0, item); return list; });

  const canvasVariants = family ? makeCanvasVariants(family) : undefined;
  const specs = canvasVariants ?? PRINT_SIZE_SPECS;

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please choose a PNG, JPG, or WEBP artwork or mockup file.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Image file must be under 6 MB.');
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ dataUrl }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          setError(data.error || 'Could not upload artwork file.');
          return;
        }
        setImageUrl(data.url);
      } catch {
        setError('Network error while uploading artwork.');
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setError('Could not read the selected image file.');
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const url = editingProduct
        ? `/api/admin/products/${encodeURIComponent(editingProduct.id)}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          subtitle,
          zodiacSign,
          category,
          status,
          isFeatured,
          ...views,
          gallery,
          isInHouseExclusive,
          isBestSeller,
          isHotSelling,
          imageUrl,
          description,
          paperSpec: editingProduct?.paperSpec, // not editable here; left out, the server would replace it
          canvasFamily: family,
          variants: family ? Object.fromEntries(Object.entries(variants).map(([key, v]) => [key, { qikinkSku: v.qikinkSku, inStock: v.inStock, customPriceInr: v.customPriceInr, minPriceInr: v.minPriceInr, costInr: v.costInr, sku: v.sku, supplierSku: v.supplierSku, fulfillmentProvider: v.fulfillmentProvider }])) : variants,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not save artwork.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Network error while saving artwork.');
    } finally {
      setSaving(false);
    }
  };

  const field = (id: string, label: string, value: string, set: (value: string) => void, required = false, hint?: string) => <label className="adm-field" htmlFor={id}><span>{label}</span><input id={id} type="text" required={required} value={value} onChange={event => set(event.target.value)} placeholder={hint} /></label>;
  const tick = (label: string, value: boolean, set: (value: boolean) => void) => <label className="adm-tick"><input type="checkbox" checked={value} onChange={event => set(event.target.checked)} />{label}</label>;
  const change = (size: string, next: Partial<(typeof variants)[string]>) => setVariants(prev => ({ ...prev, [size]: { ...prev[size], ...next } }));

  return <Sheet kind="form" title={editingProduct ? 'Edit ' + editingProduct.title : 'Add an artwork'} onClose={onClose} busy={saving}>
    <form onSubmit={handleSubmit} className="adm-product">
      <div className="adm-sheet-body">
        {error && <p className="adm-notice" data-bad role="alert">{error}</p>}
        <div className="adm-product-top">
          <Thumb src={imageUrl} size={148} />
          <div>
            <label className="adm-field" htmlFor="prod-image"><span>Image address</span><input id="prod-image" type="text" required value={imageUrl} onChange={event => setImageUrl(event.target.value)} /></label>
            <input ref={fileInputRef} id="prod-file-upload" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} hidden />
            <p className="adm-upload"><button type="button" className="adm-button" disabled={uploading} onClick={() => fileInputRef.current?.click()}><Upload size={16} aria-hidden="true" />{uploading ? 'Uploading' : 'Upload image'}</button>
              <label className="adm-select"><span className="sr-only">Use a placeholder instead</span><select value={STUDIO_SLOT_PRESETS.some(preset => preset.url === imageUrl) ? imageUrl : ''} onChange={event => event.target.value && setImageUrl(event.target.value)}><option value="">Or use a placeholder</option>{STUDIO_SLOT_PRESETS.map(preset => <option key={preset.url} value={preset.url}>{preset.label}</option>)}</select></label></p>
            <p className="adm-note">PNG, JPG or WEBP, up to 6 MB. Anyone with the address can see the image.</p>
          </div>
        </div>
        <div className="adm-pair">{field('prod-title', 'Title', title, setTitle, true)}{field('prod-zodiac', 'Deity, sign or subject', zodiacSign, setZodiacSign, true)}</div>
        <div className="adm-pair">{field('prod-subtitle', 'Subtitle', subtitle, setSubtitle)}
          <label className="adm-field" htmlFor="prod-category"><span>Category</span><select id="prod-category" value={category} onChange={event => setCategory(event.target.value as ZodiacCategory)}>{CATEGORIES.map(name => <option key={name} value={name}>{name}</option>)}</select></label></div>
        <label className="adm-field" htmlFor="prod-desc"><span>Description</span><textarea id="prod-desc" rows={4} value={description} onChange={event => setDescription(event.target.value)} /></label>
        <div className="adm-pair">
          <label className="adm-field" htmlFor="prod-status"><span>Visibility</span><select id="prod-status" value={status} onChange={event => setStatus(event.target.value as Product['status'])}><option value="active">On sale</option><option value="draft">Draft, hidden from the store</option><option value="archived">Archived, kept for records</option></select></label>
          {!editingProduct && <label className="adm-field" htmlFor="prod-shape"><span>Shape</span><select id="prod-shape" value={family} onChange={event => { const next = event.target.value as CanvasFamily; setFamily(next); setVariants(editVariants(makeCanvasVariants(next))); }}><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="square">Square</option></select></label>}
        </div>
        <div className="adm-ticks">{tick('Bestseller', isBestSeller, setIsBestSeller)}{tick('Featured', isFeatured, setIsFeatured)}{tick('Hot selling', isHotSelling, setIsHotSelling)}{tick('In-house exclusive', isInHouseExclusive, setIsInHouseExclusive)}</div>
        <h3>Pictures</h3>
        <p className="adm-note">The side view, close-up and rooms appear in the product gallery. Gallery pictures can be tied to a finish, so choosing that finish on the store shows them first.</p>
        <input ref={pictureInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={event => void placePicture(event)} />
        <ul className="adm-views">{VIEWS.map(([key, name]) => <li key={key}>{views[key] ? <Thumb src={views[key]} size={84} /> : <span className="adm-thumb adm-thumb-empty" style={{ width: 84, height: 84 }} />}<b>{name}</b>
          <span className="adm-row"><button type="button" className="adm-button" disabled={Boolean(busyPicture)} onClick={() => pickPicture({ view: key })}>{busyPicture === key ? 'Uploading' : views[key] ? 'Replace' : 'Upload'}</button>{views[key] && <button type="button" className="adm-icon" aria-label={'Remove the ' + name.toLowerCase()} onClick={() => setViews(v => ({ ...v, [key]: '' }))}><Trash2 size={15} aria-hidden="true" /></button>}</span></li>)}</ul>
        <ul className="adm-gallery">{gallery.map((item, i) => <li key={item.url + i}><Thumb src={item.url} size={84} />
          <label className="adm-field"><span>Finish</span><select value={item.finish ?? ''} onChange={event => setGallery(g => g.map((x, j) => j === i ? { ...x, finish: (event.target.value || undefined) as GalleryImage['finish'] } : x))}><option value="">Any finish</option>{Object.entries(FINISH_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label className="adm-field"><span>Caption</span><input value={item.label ?? ''} maxLength={60} onChange={event => setGallery(g => g.map((x, j) => j === i ? { ...x, label: event.target.value } : x))} /></label>
          <span className="adm-row"><button type="button" className="adm-icon" aria-label="Move earlier" disabled={i === 0} onClick={() => moveGallery(i, -1)}><ArrowUp size={15} aria-hidden="true" /></button><button type="button" className="adm-icon" aria-label="Move later" disabled={i === gallery.length - 1} onClick={() => moveGallery(i, 1)}><ArrowDown size={15} aria-hidden="true" /></button><button type="button" className="adm-button" disabled={Boolean(busyPicture)} onClick={() => pickPicture({ index: i })}>Replace</button><button type="button" className="adm-icon" aria-label="Remove this picture" onClick={() => setGallery(g => g.filter((_, j) => j !== i))}><Trash2 size={15} aria-hidden="true" /></button></span></li>)}</ul>
        <button type="button" className="adm-button" disabled={Boolean(busyPicture) || gallery.length >= 24} onClick={() => pickPicture({})}><Upload size={16} aria-hidden="true" />{busyPicture === 'gallery' ? 'Uploading' : 'Add a gallery picture'}</button>

        <h3>Options, prices and codes</h3>
        <p className="adm-note">{family ? 'Each option takes its price from Prices and margins. Enter a price here only to override it for this artwork. The minimum is the lowest a coupon may bring it to; empty uses the cost-based floor. Product codes are your own; the Qikink SKU is what is sent for printing.' : 'Prices are in rupees and include delivery. A saved price is live in the store straight away.'}</p>
        {family ? <div className="adm-scroll"><table className="adm-table adm-twin adm-edit adm-variants"><thead><tr><th>Option</th><th>Price</th><th>Own price</th><th>Minimum</th><th>Making cost</th><th>Margin</th><th>Product code</th><th>Made by</th><th>Supplier code</th><th>In stock</th></tr></thead>
          <tbody>{Object.keys(variants).map(size => {
            const spec = editingProduct?.variants[size] ?? specs[size], value = variants[size], listed = listedPrice(rules, size);
            const price = Number(value.customPriceInr) > 0 ? Number(value.customPriceInr) : listed, cost = Number(value.costInr) > 0 ? Number(value.costInr) : undefined;
            const m = margin(rules, size, { costInr: cost }, price), floor = minimumPrice(rules, size, { priceInr: price, costInr: cost, minPriceInr: Number(value.minPriceInr) > 0 ? Number(value.minPriceInr) : undefined });
            return <tr key={size}><th scope="row"><b>{spec.label}</b><br /><small className="adm-muted">{spec.dimensionsCm}</small></th>
              <td>{formatInr(price)}{Number(value.customPriceInr) > 0 && <><br /><small className="adm-muted">list {formatInr(listed)}</small></>}</td>
              <td><input aria-label={spec.label + ' own price'} type="number" min={1} placeholder="List" value={value.customPriceInr} onChange={event => change(size, { customPriceInr: event.target.value })} /></td>
              <td><input aria-label={spec.label + ' minimum price'} type="number" min={1} placeholder={floor ? String(floor) : 'None'} value={value.minPriceInr} onChange={event => change(size, { minPriceInr: event.target.value })} /></td>
              <td><input aria-label={spec.label + ' making cost'} type="number" min={1} placeholder={String(m.cost.making || '')} value={value.costInr} onChange={event => change(size, { costInr: event.target.value })} /></td>
              <td>{m.cost.making ? <span className="adm-money" data-tone={m.rate < 0 ? 'cancelled' : m.rate < .2 ? 'pending' : 'delivered'}>{formatInr(m.profit)}<small>{Math.round(m.rate * 100)}%</small></span> : <small className="adm-muted">No cost</small>}</td>
              <td><input aria-label={spec.label + ' product code'} placeholder={editingProduct ? defaultSku(editingProduct.id, size) : 'Automatic'} value={value.sku} onChange={event => change(size, { sku: event.target.value.toUpperCase() })} /></td>
              <td><select aria-label={spec.label + ' made by'} value={value.fulfillmentProvider} onChange={event => change(size, { fulfillmentProvider: event.target.value as 'qikink' | 'supplier' })}><option value="qikink">Qikink</option><option value="supplier">Own supplier</option></select></td>
              <td>{value.fulfillmentProvider === 'qikink' ? <input aria-label={spec.label + ' Qikink SKU'} placeholder="v-…" value={value.qikinkSku} onChange={event => change(size, { qikinkSku: event.target.value, inStock: value.qikinkSku ? value.inStock : true })} /> : <input aria-label={spec.label + ' supplier code'} placeholder="Optional" value={value.supplierSku} onChange={event => change(size, { supplierSku: event.target.value })} />}</td>
              <td>{tick('In stock', value.inStock, inStock => change(size, { inStock }))}</td></tr>;
          })}</tbody></table></div>
        : <ul className="adm-sizes">{Object.keys(variants).map(size => {
          const spec = editingProduct?.variants[size] ?? specs[size], supplier = canvasVariants?.[size]?.fulfillmentProvider === 'supplier', value = variants[size];
          return <li key={size}><span><b>{spec.label}</b><small>{spec.dimensionsCm}</small></span>
            <label className="adm-field" htmlFor={'price-' + size}><span>Price (₹)</span><input id={'price-' + size} type="number" min={1} max={99999} required value={value.priceInr} onChange={event => change(size, { priceInr: event.target.value })} /></label>
            <label className="adm-field" htmlFor={'sku-' + size}><span>{supplier ? 'Canvas supplier' : 'Qikink SKU'}</span><input id={'sku-' + size} type="text" disabled={supplier} placeholder={supplier ? 'Arranged by hand' : ''} value={value.qikinkSku} onChange={event => change(size, { qikinkSku: event.target.value, inStock: value.qikinkSku ? value.inStock : true })} /></label>
            {tick('In stock', value.inStock, inStock => change(size, { inStock }))}</li>;
        })}</ul>}
      </div>
      <footer className="adm-sheet-end"><button type="button" className="adm-button" disabled={saving} onClick={onClose}>Cancel</button><button type="submit" className="adm-button adm-primary" disabled={saving || uploading} aria-busy={saving}>{saving ? 'Saving' : editingProduct ? 'Save changes' : 'Add artwork'}</button></footer>
    </form>
  </Sheet>;
}
