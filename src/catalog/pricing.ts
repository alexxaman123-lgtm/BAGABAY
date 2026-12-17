import type { CanvasFrame, CanvasSize, PrintSizeKey, Product, SizeVariant } from '../types/commerce';

/**
 * The price list, and what each piece costs to make and deliver. Stored in the database and edited in admin;
 * these defaults are used until the first save, and fill any field a saved copy does not have.
 */
export interface PricingRules {
  /** Stretched canvas list price per size, delivery included. */
  base: Record<CanvasSize, number>;
  /** Box frame = stretched price × this. */
  boxMultiplier: number;
  /** Floater frame target selling price = box frame list price × this. */
  floaterTargetMultiplier: number;
  /** The floater list price is set so that this discount brings it back to its target: list = target ÷ (1 − this). */
  floaterPlannedDiscount: number;
  /** Making cost per size and finish, and delivery per size, in rupees. */
  costs: Record<CanvasSize, { stretched: number; box: number; floater: number; delivery: number }>;
  /** Packing materials per canvas. */
  packagingInr: number;
  /** Payment processing as a share of what the customer pays (Razorpay 2% + 18% GST). */
  paymentFeeRate: number;
  /** Lowest margin a coupon may leave, used for any option without its own minimum selling price. */
  minMarginRate: number;
}

export const SIZES: CanvasSize[] = ['8x12', '16x20', '18x18', '24x24', '36x36', '20x30', '24x36'];
export const FRAMES: CanvasFrame[] = ['stretched', 'box', 'floater'];
/** Sizes made only as stretched canvas. */
export const STRETCHED_ONLY: CanvasSize[] = ['8x12', '16x20'];

// Vite strips internal cost defaults from the browser bundle. The CRM loads
// them from the authenticated store endpoint. Worker and Node retain them.
declare const __BAGABAY_CLIENT__: boolean;
const client = typeof __BAGABAY_CLIENT__ !== 'undefined' && __BAGABAY_CLIENT__;
export const DEFAULT_PRICING: PricingRules = {
  base: { '8x12': 999, '16x20': 1999, '18x18': 2858, '24x24': 4169, '36x36': 7194, '20x30': 4095, '24x36': 5244 },
  boxMultiplier: 1.45,
  floaterTargetMultiplier: 2,
  floaterPlannedDiscount: 0.3,
  costs: client ? Object.fromEntries(SIZES.map(size =>
    [size, { stretched: 0, box: 0, floater: 0, delivery: 0 }])) as PricingRules['costs'] : {
    '8x12': { stretched: 0, box: 0, floater: 0, delivery: 0 },
    '16x20': { stretched: 0, box: 0, floater: 0, delivery: 0 },
    '18x18': { stretched: 350, box: 495, floater: 790, delivery: 500 },
    '24x24': { stretched: 640, box: 880, floater: 1400, delivery: 600 },
    '36x36': { stretched: 1440, box: 1980, floater: 3150, delivery: 700 },
    '20x30': { stretched: 668, box: 950, floater: 1460, delivery: 550 },
    '24x36': { stretched: 960, box: 1320, floater: 2100, delivery: 600 },
  },
  packagingInr: 0,
  paymentFeeRate: client ? 0 : 0.0236,
  minMarginRate: client ? 0 : 0.25,
};

const num = (value: unknown, fallback: number, min = 0, max = 1e7) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fallback;

/** Fills a stored or submitted copy from the defaults and drops anything out of range. */
export function normalisePricing(input: unknown): PricingRules {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<PricingRules>;
  const d = DEFAULT_PRICING;
  const base = {} as PricingRules['base'], costs = {} as PricingRules['costs'];
  for (const size of SIZES) {
    base[size] = Math.round(num(raw.base?.[size], d.base[size], 1, 999999));
    const c = raw.costs?.[size];
    costs[size] = { stretched: num(c?.stretched, d.costs[size].stretched), box: num(c?.box, d.costs[size].box), floater: num(c?.floater, d.costs[size].floater), delivery: num(c?.delivery, d.costs[size].delivery) };
  }
  return {
    base, costs,
    boxMultiplier: num(raw.boxMultiplier, d.boxMultiplier, 0.1, 20),
    floaterTargetMultiplier: num(raw.floaterTargetMultiplier, d.floaterTargetMultiplier, 0.1, 20),
    floaterPlannedDiscount: num(raw.floaterPlannedDiscount, d.floaterPlannedDiscount, 0, 0.9),
    packagingInr: num(raw.packagingInr, d.packagingInr),
    paymentFeeRate: num(raw.paymentFeeRate, d.paymentFeeRate, 0, 0.5),
    minMarginRate: num(raw.minMarginRate, d.minMarginRate, 0, 0.9),
  };
}

/** Size and finish of an option key: '24x24', '24x24-box-black', '24x36-floater-gold'. */
export function parseOption(key: string): { size: CanvasSize; frame: CanvasFrame; colour: 'black' | 'gold' } {
  const [size, frame, colour] = key.split('-');
  return { size: size as CanvasSize, frame: (frame === 'box' || frame === 'floater' ? frame : 'stretched'), colour: colour === 'gold' ? 'gold' : 'black' };
}

export interface PriceBreakdown { stretched: number; box: number; floaterTarget: number; floater: number }
/** List prices for one size, from the rules. Whole rupees. */
export function sizePrices(rules: PricingRules, size: CanvasSize): PriceBreakdown {
  const stretched = rules.base[size] ?? DEFAULT_PRICING.base[size];
  const box = Math.round(stretched * rules.boxMultiplier);
  const floaterTarget = Math.round(box * rules.floaterTargetMultiplier);
  const floater = Math.round(floaterTarget / (1 - rules.floaterPlannedDiscount));
  return { stretched, box, floaterTarget, floater };
}
export function listedPrice(rules: PricingRules, key: string): number {
  const { size, frame } = parseOption(key);
  if (!(size in rules.base)) return 0;
  return sizePrices(rules, size)[frame];
}

/** Everything one canvas costs to get to the customer at a given selling price. */
export function unitCost(rules: PricingRules, key: string, variant: Pick<SizeVariant, 'costInr'> | undefined, sellingInr: number): { making: number; delivery: number; packaging: number; payment: number; total: number } {
  const { size, frame } = parseOption(key), c = rules.costs[size];
  const making = variant?.costInr ?? c?.[frame] ?? 0, delivery = c?.delivery ?? 0, packaging = rules.packagingInr, payment = Math.round(sellingInr * rules.paymentFeeRate);
  return { making, delivery, packaging, payment, total: making + delivery + packaging + payment };
}
/** Whether a making cost has been entered for this option. */
export const costKnown = (rules: PricingRules, key: string, variant?: Pick<SizeVariant, 'costInr'>) => (variant?.costInr ?? rules.costs[parseOption(key).size]?.[parseOption(key).frame] ?? 0) > 0;

/**
 * The lowest price a coupon may bring this option to: its own minimum if one is set, otherwise the price that still
 * leaves the minimum margin after making, delivery, packing and payment costs. Never above the list price.
 */
export function minimumPrice(rules: PricingRules, key: string, variant: Pick<SizeVariant, 'minPriceInr' | 'costInr' | 'priceInr'>): number {
  if (typeof variant.minPriceInr === 'number' && variant.minPriceInr > 0) return Math.min(variant.minPriceInr, variant.priceInr);
  const { making, delivery, packaging } = unitCost(rules, key, variant, 0), fixed = making + delivery + packaging;
  if (fixed <= 0) return 0;
  return Math.min(variant.priceInr, Math.ceil(fixed / Math.max(0.05, 1 - rules.paymentFeeRate - rules.minMarginRate)));
}

/** Profit and margin of one canvas sold at a price. */
export function margin(rules: PricingRules, key: string, variant: Pick<SizeVariant, 'costInr'> | undefined, sellingInr: number) {
  const cost = unitCost(rules, key, variant, sellingInr), profit = sellingInr - cost.total;
  return { cost, profit, rate: sellingInr > 0 ? profit / sellingInr : 0 };
}

/** The shop's own code for an option, unless one has been set by hand. Stable: built from the product's id. */
export const defaultSku = (productId: string, key: string) => 'BB-' + productId.replace(/^prod-/, '').replace(/-canvas$/, '').toUpperCase() + '-' + key.toUpperCase();

/** Applies the price list to a product: each option's price is its own price if one is set, otherwise the list price. */
export function applyPricing(product: Product, rules: PricingRules): Product {
  if (!product.canvasFamily) return product;
  const variants: Product['variants'] = {};
  for (const [key, variant] of Object.entries(product.variants)) {
    const listed = listedPrice(rules, key);
    const priceInr = typeof variant.customPriceInr === 'number' && variant.customPriceInr > 0 ? variant.customPriceInr : listed || variant.priceInr;
    variants[key] = { ...variant, priceInr, sku: variant.sku || defaultSku(product.id, key) };
  }
  return { ...product, variants };
}

export const optionKeys = (product: Product) => Object.keys(product.variants) as PrintSizeKey[];
