import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload, X } from 'lucide-react';
import type { PrintSizeKey, Product, ZodiacCategory } from '../types/commerce';
import { PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { ArtworkImage } from './ArtworkImage';

interface AdminProductModalProps {
  open: boolean;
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

const SIZES: PrintSizeKey[] = ['8x12', '16x20', '20x30'];

export function AdminProductModal({
  open,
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
  const [variants, setVariants] = useState<
    Record<PrintSizeKey, { priceInr: string; qikinkSku: string; inStock: boolean }>
  >({
    '8x12': { priceInr: '599', qikinkSku: 'BB-NEW-8X12', inStock: true },
    '16x20': { priceInr: '1299', qikinkSku: 'BB-NEW-16X20', inStock: true },
    '20x30': { priceInr: '1999', qikinkSku: 'BB-NEW-20X30', inStock: true },
  });
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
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
      setVariants({
        '8x12': {
          priceInr: String(editingProduct.variants['8x12'].priceInr),
          qikinkSku: editingProduct.variants['8x12'].qikinkSku,
          inStock: editingProduct.variants['8x12'].inStock,
        },
        '16x20': {
          priceInr: String(editingProduct.variants['16x20'].priceInr),
          qikinkSku: editingProduct.variants['16x20'].qikinkSku,
          inStock: editingProduct.variants['16x20'].inStock,
        },
        '20x30': {
          priceInr: String(editingProduct.variants['20x30'].priceInr),
          qikinkSku: editingProduct.variants['20x30'].qikinkSku,
          inStock: editingProduct.variants['20x30'].inStock,
        },
      });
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
      setVariants({
        '8x12': { priceInr: '599', qikinkSku: 'BB-ART-8X12', inStock: true },
        '16x20': { priceInr: '1299', qikinkSku: 'BB-ART-16X20', inStock: true },
        '20x30': { priceInr: '1999', qikinkSku: 'BB-ART-20X30', inStock: true },
      });
    }
  }, [open, editingProduct]);

  if (!open) return null;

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
          variants: {
            '8x12': {
              priceInr: Number(variants['8x12'].priceInr),
              qikinkSku: variants['8x12'].qikinkSku,
              inStock: variants['8x12'].inStock,
            },
            '16x20': {
              priceInr: Number(variants['16x20'].priceInr),
              qikinkSku: variants['16x20'].qikinkSku,
              inStock: variants['16x20'].inStock,
            },
            '20x30': {
              priceInr: Number(variants['20x30'].priceInr),
              qikinkSku: variants['20x30'].qikinkSku,
              inStock: variants['20x30'].inStock,
            },
          },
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white text-neutral-950 rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 id="product-modal-title" className="font-display text-lg font-extrabold">
            {editingProduct ? `Edit Artwork — ${editingProduct.title}` : 'Add New Sacred Artwork'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close artwork form"
            className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-title" className="block text-xs font-semibold text-neutral-700 mb-1">
                Artwork Title
              </label>
              <input
                id="prod-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Siddhi Vinayak Ganesha"
                className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#BC1E22]"
              />
            </div>

            <div>
              <label htmlFor="prod-zodiac" className="block text-xs font-semibold text-neutral-700 mb-1">
                Deity / Zodiac / Sacred Motif
              </label>
              <input
                id="prod-zodiac"
                type="text"
                required
                value={zodiacSign}
                onChange={(e) => setZodiacSign(e.target.value)}
                placeholder="e.g. Ganesha, Navagraha, Shri Yantra"
                className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#BC1E22]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prod-subtitle" className="block text-xs font-semibold text-neutral-700 mb-1">
                Short Subtitle
              </label>
              <input
                id="prod-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Temple Edition Gold-Leaf Wall Print"
                className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#BC1E22]"
              />
            </div>

            <div>
              <label htmlFor="prod-category" className="block text-xs font-semibold text-neutral-700 mb-1">
                Collection
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ZodiacCategory)}
                className="w-full h-10 px-3 rounded-lg border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#BC1E22]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Design / Mockup Upload + Preview */}
          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-24 aspect-[3/4] rounded-lg overflow-hidden border border-neutral-200 bg-white shrink-0">
                <ArtworkImage
                  src={imageUrl}
                  alt={title || 'Artwork preview'}
                  category={category}
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="prod-file-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3.5 rounded-lg bg-[#141210] hover:bg-neutral-800 disabled:opacity-60 text-[#FFD426] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload Product Image or Mockup'}</span>
                  </button>
                  <span className="text-[11px] text-neutral-500">
                    PNG, JPG, or WEBP up to 6 MB. Anyone with the image link can view it.
                  </span>
                </div>

                <div>
                  <label htmlFor="prod-image" className="block text-[11px] font-semibold text-neutral-600 mb-1">
                    Image Path or HTTPS URL
                  </label>
                  <input
                    id="prod-image"
                    type="text"
                    required
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-neutral-300 text-xs font-mono focus:outline-none focus:border-[#BC1E22]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-neutral-500 mr-1">Or use design slot:</span>
                  {STUDIO_SLOT_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                        imageUrl === preset.url
                          ? 'bg-[#141210] text-[#FFD426] border-[#141210]'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="prod-desc" className="block text-xs font-semibold text-neutral-700 mb-1">
              Description
            </label>
            <textarea
              id="prod-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Auspicious meaning and story behind this exclusive BagaBay artwork..."
              className="w-full p-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#BC1E22]"
            />
          </div>

          {/* 3-Size Pricing & Fulfillment SKU Table */}
          <div className="border-t border-neutral-200 pt-4">
            <h3 className="text-xs font-bold text-neutral-900 mb-3">
              Print Size Pricing (INR) & Fulfillment SKU Mapping
            </h3>
            <div className="space-y-2.5">
              {SIZES.map((sizeKey) => (
                <div
                  key={sizeKey}
                  className="grid grid-cols-12 gap-3 items-center bg-neutral-50 p-3 rounded-xl border border-neutral-200"
                >
                  <div className="col-span-3">
                    <p className="text-sm font-bold text-neutral-900">{PRINT_SIZE_SPECS[sizeKey].label}</p>
                    <p className="text-[11px] font-mono text-neutral-500">
                      {PRINT_SIZE_SPECS[sizeKey].dimensionsCm}
                    </p>
                  </div>
                  <div className="col-span-4">
                    <label htmlFor={`price-${sizeKey}`} className="block text-[11px] text-neutral-600 mb-0.5">
                      Price (₹)
                    </label>
                    <input
                      id={`price-${sizeKey}`}
                      type="number"
                      min={99}
                      max={99999}
                      required
                      value={variants[sizeKey].priceInr}
                      onChange={(e) =>
                        setVariants((prev) => ({
                          ...prev,
                          [sizeKey]: { ...prev[sizeKey], priceInr: e.target.value },
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-neutral-300 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div className="col-span-5">
                    <label htmlFor={`sku-${sizeKey}`} className="block text-[11px] text-neutral-600 mb-0.5">
                      Fulfillment SKU
                    </label>
                    <input
                      id={`sku-${sizeKey}`}
                      type="text"
                      required
                      value={variants[sizeKey].qikinkSku}
                      onChange={(e) =>
                        setVariants((prev) => ({
                          ...prev,
                          [sizeKey]: { ...prev[sizeKey], qikinkSku: e.target.value.toUpperCase() },
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-neutral-300 text-xs font-mono uppercase"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-neutral-200">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBestSeller}
                  onChange={(e) => setIsBestSeller(e.target.checked)}
                  className="rounded border-neutral-300"
                />
                Best Seller
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHotSelling}
                  onChange={(e) => setIsHotSelling(e.target.checked)}
                  className="rounded border-neutral-300"
                />
                Hot Selling
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInHouseExclusive}
                  onChange={(e) => setIsInHouseExclusive(e.target.checked)}
                  className="rounded border-neutral-300"
                />
                In-House Exclusive
              </label>

              <div className="inline-flex items-center gap-2 text-xs">
                <label htmlFor="prod-status" className="font-medium text-neutral-700">
                  Visibility:
                </label>
                <select
                  id="prod-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'active' | 'draft')}
                  className="h-8 px-2 rounded-lg border border-neutral-300 bg-white text-xs font-medium"
                >
                  <option value="active">Active on Store</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="h-10 px-5 rounded-xl bg-[#BC1E22] hover:bg-[#9C161A] disabled:opacity-60 text-white text-xs font-bold"
              >
                {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Publish Artwork'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
