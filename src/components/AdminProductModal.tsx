import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import { Sheet, Thumb } from '../admin/ui';
import type { CanvasFamily, Product, ZodiacCategory } from '../types/commerce';
import { makeCanvasVariants } from '../catalog/canvasOptions';
import { PRINT_SIZE_SPECS } from '../utils/commerceRules';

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
];

const STUDIO_SLOT_PRESETS = [
  { label: 'Astrology Slot', url: 'slot:astrology-navagraha' },
  { label: 'Religious Slot', url: 'slot:religious-shri-yantra' },
  { label: 'God Artwork Slot', url: 'slot:god-ganesha' },
];

function editVariants(variants: Product['variants']) {
  return Object.fromEntries(Object.values(variants).map(v => [v.size, { priceInr: String(v.priceInr), qikinkSku: v.qikinkSku, inStock: v.inStock }]));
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
  const [status, setStatus] = useState<'active' | 'draft'>('active');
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
  }, []);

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
          isInHouseExclusive,
          isBestSeller,
          isHotSelling,
          imageUrl,
          description,
          paperSpec: editingProduct?.paperSpec, // not editable here; left out, the server would replace it
          canvasFamily: family,
          variants,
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
          <label className="adm-field" htmlFor="prod-status"><span>Visibility</span><select id="prod-status" value={status} onChange={event => setStatus(event.target.value as 'active' | 'draft')}><option value="active">On sale</option><option value="draft">Draft, hidden from the store</option></select></label>
          {!editingProduct && <label className="adm-field" htmlFor="prod-shape"><span>Shape</span><select id="prod-shape" value={family} onChange={event => { const next = event.target.value as CanvasFamily; setFamily(next); setVariants(editVariants(makeCanvasVariants(next))); }}><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="square">Square</option></select></label>}
        </div>
        <div className="adm-ticks">{tick('Bestseller', isBestSeller, setIsBestSeller)}{tick('Hot selling', isHotSelling, setIsHotSelling)}{tick('In-house exclusive', isInHouseExclusive, setIsInHouseExclusive)}</div>
        <h3>Sizes, prices and product codes</h3>
        <p className="adm-note">Prices are in rupees and include delivery. A saved price is live in the store straight away.</p>
        <ul className="adm-sizes">{Object.keys(variants).map(size => {
          const spec = editingProduct?.variants[size] ?? specs[size], supplier = canvasVariants?.[size]?.fulfillmentProvider === 'supplier', value = variants[size];
          return <li key={size}><span><b>{spec.label}</b><small>{spec.dimensionsCm}</small></span>
            <label className="adm-field" htmlFor={'price-' + size}><span>Price (₹)</span><input id={'price-' + size} type="number" min={1} max={99999} required value={value.priceInr} onChange={event => change(size, { priceInr: event.target.value })} /></label>
            <label className="adm-field" htmlFor={'sku-' + size}><span>{supplier ? 'Canvas supplier' : 'Qikink SKU'}</span><input id={'sku-' + size} type="text" disabled={supplier} placeholder={supplier ? 'Arranged by hand' : ''} value={value.qikinkSku} onChange={event => change(size, { qikinkSku: event.target.value, inStock: value.qikinkSku ? value.inStock : true })} /></label>
            {tick('In stock', value.inStock, inStock => change(size, { inStock }))}</li>;
        })}</ul>
      </div>
      <footer className="adm-sheet-end"><button type="button" className="adm-button" disabled={saving} onClick={onClose}>Cancel</button><button type="submit" className="adm-button adm-primary" disabled={saving || uploading}>{saving ? 'Saving' : editingProduct ? 'Save changes' : 'Add artwork'}</button></footer>
    </form>
  </Sheet>;
}
