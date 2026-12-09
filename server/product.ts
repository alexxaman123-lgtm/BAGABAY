import crypto from 'node:crypto';
import type { PrintSizeKey, Product, ZodiacCategory } from '../src/types/commerce';
import { PRINT_SIZE_SPECS, validateSafeImageUrl } from '../src/utils/commerceRules';
import { sanitizeMultilineText, sanitizeSku, sanitizeText } from '../src/utils/sanitize';

const VALID_CATEGORIES: ZodiacCategory[] = [
  'Astrological Artworks',
  'Religious Artworks',
  'God Artworks',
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
  const status = body.status === 'draft' ? 'draft' : 'active';
  const isInHouseExclusive = body.isInHouseExclusive !== false;
  const isFeatured = Boolean(body.isFeatured ?? true);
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
    { priceInr?: unknown; qikinkSku?: unknown; inStock?: unknown }
  >;
  const sizes: PrintSizeKey[] = ['8x12', '16x20', '20x30'];
  const variants = {} as Product['variants'];

  for (const size of sizes) {
    const incoming = rawVariants[size] || {};
    const priceNum = Number(incoming.priceInr);
    if (!Number.isInteger(priceNum) || priceNum < 1 || priceNum > 99999) {
      return { error: `Price for ${PRINT_SIZE_SPECS[size].label} must be a whole rupee amount between ₹1 and ₹99,999.` };
    }
    const inputSku = incoming.qikinkSku;
    const cleanedSku = sanitizeSku(inputSku);
    if (inputSku != null && inputSku !== '' && !cleanedSku) {
      return { error: `Enter a valid fulfillment SKU for ${PRINT_SIZE_SPECS[size].label}. Copy the exact Store SKU from Qikink.` };
    }
    const sku =
      cleanedSku || `BB-${slugify(title).slice(0, 5).toUpperCase() || 'ART'}-${size.toUpperCase()}`;

    variants[size] = {
      size,
      label: PRINT_SIZE_SPECS[size].label,
      dimensionsCm: PRINT_SIZE_SPECS[size].dimensionsCm,
      priceInr: Math.round(priceNum),
      qikinkSku: sku,
      inStock: incoming.inStock !== false,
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
    studioAngleUrl: existing?.studioAngleUrl,
    studioCloseupUrl: existing?.studioCloseupUrl,
    roomMockupUrl: existing?.roomMockupUrl,
    roomMockup2Url: existing?.roomMockup2Url,
    isInHouseExclusive,
    isFeatured,
    isBestSeller,
    isHotSelling,
    status,
    variants,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
  };
}

