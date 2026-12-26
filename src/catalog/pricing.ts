import type { CanvasFrame, CanvasSize, FrameColour, PrintSizeKey, Product, SizeVariant } from '../types/commerce';

/** Rupees per size and finish. Sizes made only as stretched canvas carry 0 for the frames. */
export type PriceTable = Record<CanvasSize, Record<CanvasFrame, number>>;

/**
 * The price list, and what each piece costs to make and deliver. Stored in the database and edited in admin;
 * these defaults are used until the first save, and fill any field a saved copy does not have.
 */
export interface PricingRules {
  /** What the customer pays, delivery included. */
  prices: PriceTable;
  /** MRP: shown crossed out beside the price, the difference being the discount. Never below the price. */
  mrp: PriceTable;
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
  prices: {
    '8x12': { stretched: 849, box: 0, floater: 0 },
    '16x20': { stretched: 1699, box: 0, floater: 0 },
    '18x18': { stretched: 2499, box: 3399, floater: 4399 },
    '24x24': { stretched: 3599, box: 4799, floater: 6499 },
    '36x36': { stretched: 8999, box: 9999, floater: 10999 },
    '20x30': { stretched: 3499, box: 4799, floater: 6499 },
    '24x36': { stretched: 5999, box: 7999, floater: 9999 },
  },
  mrp: {
    '8x12': { stretched: 999, box: 0, floater: 0 },
    '16x20': { stretched: 1999, box: 0, floater: 0 },
    '18x18': { stretched: 2899, box: 4199, floater: 5299 },
    '24x24': { stretched: 4199, box: 5999, floater: 7799 },
    '36x36': { stretched: 10499, box: 12499, floater: 13199 },
    '20x30': { stretched: 4099, box: 5999, floater: 7799 },
    '24x36': { stretched: 6999, box: 9999, floater: 12000 },
  },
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
  const prices = {} as PriceTable, mrp = {} as PriceTable, costs = {} as PricingRules['costs'];
  for (const size of SIZES) {
    prices[size] = { stretched: 0, box: 0, floater: 0 };
    mrp[size] = { stretched: 0, box: 0, floater: 0 };
    for (const frame of FRAMES) {
      if (frame !== 'stretched' && STRETCHED_ONLY.includes(size)) continue;
      prices[size][frame] = Math.round(num(raw.prices?.[size]?.[frame], d.prices[size][frame], 1, 999999));
      mrp[size][frame] = Math.max(prices[size][frame], Math.round(num(raw.mrp?.[size]?.[frame], d.mrp[size][frame], 1, 999999)));
    }
    const c = raw.costs?.[size];
    costs[size] = { stretched: num(c?.stretched, d.costs[size].stretched), box: num(c?.box, d.costs[size].box), floater: num(c?.floater, d.costs[size].floater), delivery: num(c?.delivery, d.costs[size].delivery) };
  }
  return {
    prices, mrp, costs,
    packagingInr: num(raw.packagingInr, d.packagingInr),
    paymentFeeRate: num(raw.paymentFeeRate, d.paymentFeeRate, 0, 0.5),
    minMarginRate: num(raw.minMarginRate, d.minMarginRate, 0, 0.9),
  };
}

/** Size and finish of an option key: '24x24', '24x24-box-black', '24x36-floater-gold'. */
export function parseOption(key: string): { size: CanvasSize; frame: CanvasFrame; colour: FrameColour } {
  const [size, frame, colour] = key.split('-');
  return { size: size as CanvasSize, frame: (frame === 'box' || frame === 'floater' ? frame : 'stretched'), colour: colour === 'gold' || colour === 'white' ? colour : 'black' };
}

const listed = (table: PriceTable, key: string): number => { const { size, frame } = parseOption(key); return table[size]?.[frame] ?? 0; };
/** What an option sells for on the price list, and its MRP. 0 for an option that is not on the list. */
export const listedPrice = (rules: PricingRules, key: string) => listed(rules.prices, key);
export const listedMrp = (rules: PricingRules, key: string) => listed(rules.mrp, key);
/** The discount off MRP as a whole percent. 0 when the price is not below an MRP. */
export const percentOff = (priceInr: number, mrpInr?: number) => mrpInr && mrpInr > priceInr ? Math.round((1 - priceInr / mrpInr) * 100) : 0;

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

/** Applies the price list to a product: each option's price is its own price if one is set, otherwise the list price. The MRP is only carried where it is above that price. */
export function applyPricing(product: Product, rules: PricingRules): Product {
  if (!product.canvasFamily) return product;
  const variants: Product['variants'] = {};
  for (const [key, variant] of Object.entries(product.variants)) {
    const { mrpInr: _stored, ...rest } = variant, mrpInr = listedMrp(rules, key);
    const priceInr = typeof variant.customPriceInr === 'number' && variant.customPriceInr > 0 ? variant.customPriceInr : listedPrice(rules, key) || variant.priceInr;
    variants[key] = { ...rest, priceInr, ...(mrpInr > priceInr && { mrpInr }), sku: variant.sku || defaultSku(product.id, key) };
  }
  return { ...product, variants };
}

export const optionKeys = (product: Product) => Object.keys(product.variants) as PrintSizeKey[];
