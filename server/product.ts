import { makeCanvasVariants } from '../src/catalog/canvasOptions';
import crypto from 'node:crypto';
import type { GalleryImage, PrintSizeKey, Product, ZodiacCategory } from '../src/types/commerce';
import { PRINT_SIZE_SPECS, validateSafeImageUrl } from '../src/utils/commerceRules';
import { sanitizeMultilineText, sanitizeSku, sanitizeText } from '../src/utils/sanitize';

const VALID_CATEGORIES: ZodiacCategory[] = [
  'Astrological Artworks',
  'Religious Artworks',
  'God Artworks',
  'Nature Artworks',
  'Modern Artworks',
  'Love Artworks',
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function parseProductBody(
  body: Record<string, unknown>,
  existing?: Product
): Product | { error: string } {
  const title = sanitizeText(body.title, 80);
  const subtitle = sanitizeText(body.subtitle, 120);
  const zodiacSign = sanitizeText(body.zodiacSign, 40);
  const description = sanitizeMultilineText(body.description, 800);
  const paperSpec =
    sanitizeText(body.paperSpec, 120) ||
    '380 GSM Gallery-Wrapped Stretched Canvas · Solid Pinewood Frame · Ready to Hang';
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  const category = VALID_CATEGORIES.includes(body.category as ZodiacCategory)
    ? (body.category as ZodiacCategory)
    : 'Astrological Artworks';
  const status = body.status === 'draft' ? 'draft' : body.status === 'archived' ? 'archived' : 'active';
  const isInHouseExclusive = body.isInHouseExclusive !== false;
  const isFeatured = Boolean(body.isFeatured ?? existing?.isFeatured ?? true);
  const isBestSeller = Boolean(body.isBestSeller);
  const isHotSelling = Boolean(body.isHotSelling);

  if (title.length < 2 || title.length > 80) {
    return { error: 'Artwork title must be between 2 and 80 characters.' };
  }
  if (zodiacSign.length < 2 || zodiacSign.length > 40) {
    return { error: 'Please specify a theme or deity/sign label (2–40 chars).' };
  }
  if (!validateSafeImageUrl(imageUrl)) {
    return { error: 'Image must be an uploaded design, a studio slot, or a valid public https:// URL.' };
  }

  const rawVariants = (body.variants || {}) as Record<
    string,
    { priceInr?: unknown; qikinkSku?: unknown; inStock?: unknown; customPriceInr?: unknown; minPriceInr?: unknown; costInr?: unknown; sku?: unknown; supplierSku?: unknown; fulfillmentProvider?: unknown }
  >;
  const images: Record<string, string | undefined> = {};
  for (const key of ['studioAngleUrl', 'studioCloseupUrl', 'roomMockupUrl', 'roomMockup2Url'] as const) {
    if (!(key in body)) { images[key] = existing?.[key]; continue; }
    const url = typeof body[key] === 'string' ? (body[key] as string).trim() : '';
    if (url && !validateSafeImageUrl(url)) return { error: 'One of the extra images has an address that cannot be used.' };
    images[key] = url || undefined;
  }
  let gallery = existing?.gallery;
  if (Array.isArray(body.gallery)) {
    gallery = [];
    for (const item of body.gallery.slice(0, 24) as { url?: unknown; finish?: unknown; label?: unknown }[]) {
      const url = typeof item?.url === 'string' ? item.url.trim() : '';
      if (!url || !validateSafeImageUrl(url)) return { error: 'One of the gallery images has an address that cannot be used.' };
      const finish = typeof item.finish === 'string' && /^(stretched|box-black|box-gold|floater-black|floater-gold)$/.test(item.finish) ? item.finish as GalleryImage['finish'] : undefined;
      gallery.push({ url, ...(finish && { finish }), ...(typeof item.label === 'string' && item.label.trim() && { label: sanitizeText(item.label, 60) }) });
    }
  }
  const family = existing?.canvasFamily ?? (['square', 'portrait', 'landscape'].includes(String(body.canvasFamily)) ? body.canvasFamily as Product['canvasFamily'] : undefined);
  const canvasVariants = family ? makeCanvasVariants(family) : undefined;
  const specs = canvasVariants ?? PRINT_SIZE_SPECS;
  const sizes = Object.keys(specs) as PrintSizeKey[];
  const variants = {} as Product['variants'];

  const rupees = (value: unknown, label: string, what: string): number | undefined | { error: string } => {
    if (value === undefined || value === null || value === '') return undefined;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 999999 ? n : { error: what + ' for ' + label + ' must be a whole rupee amount between ₹1 and ₹9,99,999.' };
  };
  for (const size of sizes) {
    const incoming = rawVariants[size] || {};
    const before = existing?.variants[size];
    if (family) {
      // Canvas options take their price from the price list. A price of their own, a floor and a cost are optional.
      const label = canvasVariants![size].label;
      const custom = 'customPriceInr' in incoming ? rupees(incoming.customPriceInr, label, 'The price') : before?.customPriceInr;
      const floor = 'minPriceInr' in incoming ? rupees(incoming.minPriceInr, label, 'The minimum price') : before?.minPriceInr;
      const cost = 'costInr' in incoming ? rupees(incoming.costInr, label, 'The making cost') : before?.costInr;
      for (const v of [custom, floor, cost]) if (v && typeof v === 'object') return v;
      const provider = incoming.fulfillmentProvider === 'qikink' || incoming.fulfillmentProvider === 'supplier' ? incoming.fulfillmentProvider : before?.fulfillmentProvider ?? canvasVariants![size].fulfillmentProvider ?? 'qikink';
      const qikink = provider === 'qikink' ? sanitizeSku('qikinkSku' in incoming ? incoming.qikinkSku : before?.qikinkSku) : '';
      if (provider === 'qikink' && qikink && !/^v-[A-Za-z0-9_-]{1,126}$/.test(qikink)) return { error: 'Use the exact Qikink Store SKU beginning with v- for ' + label + '.' };
      if (qikink && Object.values(variants).some(v => v.qikinkSku === qikink)) return { error: 'Each option needs its own Qikink SKU. ' + qikink + ' is used twice.' };
      const own = typeof incoming.sku === 'string' ? incoming.sku.trim().toUpperCase() : before?.sku ?? '';
      if (own && !/^[A-Z0-9][A-Z0-9_-]{1,63}$/.test(own)) return { error: 'Product codes use letters, numbers, - and _ only (' + label + ').' };
      if (own && Object.values(variants).some(v => v.sku === own)) return { error: 'Each option needs its own product code. ' + own + ' is used twice.' };
      const supplierSku = typeof incoming.supplierSku === 'string' ? sanitizeText(incoming.supplierSku, 80) : before?.supplierSku;
      const wanted = 'inStock' in incoming ? incoming.inStock !== false : before?.inStock ?? true;
      variants[size] = {
        size, label, dimensionsCm: canvasVariants![size].dimensionsCm,
        priceInr: (custom as number | undefined) ?? canvasVariants![size].priceInr,
        qikinkSku: qikink, fulfillmentProvider: provider,
        inStock: wanted && (provider === 'supplier' || Boolean(qikink)),
        ...(own && { sku: own }), ...(custom !== undefined && { customPriceInr: custom as number }), ...(floor !== undefined && { minPriceInr: floor as number }),
        ...(cost !== undefined && { costInr: cost as number }), ...(supplierSku && { supplierSku }),
      };
      continue;
    }
    const priceNum = Number(incoming.priceInr);
    if (!Number.isInteger(priceNum) || priceNum < 1 || priceNum > 99999) {
      return { error: `Price for ${specs[size].label} must be a whole rupee amount between ₹1 and ₹99,999.` };
    }
    const supplier = canvasVariants?.[size]?.fulfillmentProvider === 'supplier';
    const inputSku = supplier ? '' : incoming.qikinkSku;
    const cleanedSku = sanitizeSku(inputSku);
    if (inputSku != null && inputSku !== '' && !cleanedSku) {
      return { error: `Enter a valid fulfillment SKU for ${specs[size].label}. Copy the exact Store SKU from Qikink.` };
    }
    const sku =
      family ? cleanedSku : cleanedSku || `BB-${slugify(title).slice(0, 5).toUpperCase() || 'ART'}-${size.toUpperCase()}`;

    if (family && sku && !/^v-[A-Za-z0-9_-]{1,126}$/.test(sku)) return { error: 'Use the exact Qikink Store SKU beginning with v-.' };
    if (sku && Object.values(variants).some(v => v.qikinkSku === sku)) return { error: 'Each option needs its own fulfillment SKU.' };
    variants[size] = {
      size,
      label: specs[size].label,
      dimensionsCm: specs[size].dimensionsCm,
      priceInr: Math.round(priceNum),
      qikinkSku: sku,
      fulfillmentProvider: supplier ? 'supplier' : 'qikink',
      inStock: incoming.inStock !== false && (supplier || !family || Boolean(sku)),
    };
  }

  return {
    id: existing ? existing.id : `prod-${crypto.randomBytes(4).toString('hex')}`,
    slug: existing ? existing.slug : slugify(title) || `art-${Date.now()}`,
    title,
    subtitle: subtitle || `${zodiacSign} Exclusive Wall Print`,
    zodiacSign,
    category,
    description:
      description ||
      'Exclusive in-house artwork designed by the BagaBay studio and printed on gallery-wrapped stretched canvas.',
    paperSpec,
    imageUrl,
    studioAngleUrl: images.studioAngleUrl,
    studioCloseupUrl: images.studioCloseupUrl,
    roomMockupUrl: images.roomMockupUrl,
    roomMockup2Url: images.roomMockup2Url,
    ...(gallery && gallery.length ? { gallery } : {}),
    isInHouseExclusive,
    isFeatured,
    isBestSeller,
    isHotSelling,
    status,
    canvasFamily: family,
    variants,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
  };
}

