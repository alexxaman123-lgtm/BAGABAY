import type { Product } from '../types/commerce';

/** Marks the file as UTF-8 for spreadsheet programs, so the rupee sign and names survive. */
export const BOM = String.fromCharCode(0xfeff);
/**
 * Artworks as a spreadsheet: one row per option, with the artwork's own fields repeated on each row. Importing groups
 * rows back by artwork id. Only the columns present are changed; everything else is kept as it is.
 */
const PRODUCT = ['id', 'slug', 'title', 'subtitle', 'zodiacSign', 'category', 'status', 'canvasFamily', 'isBestSeller', 'isFeatured', 'isHotSelling', 'imageUrl', 'description'] as const;
const OPTION = ['option', 'sku', 'qikinkSku', 'fulfillmentProvider', 'supplierSku', 'inStock', 'priceInr', 'customPriceInr', 'minPriceInr', 'costInr'] as const;
/** A cell starting with = + - or @ is prefixed with ' so a spreadsheet does not run it as a formula. */
const risky = /^[=+\-@]/;
const quote = (value: unknown) => { let s = value === undefined || value === null ? '' : String(value); if (risky.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

export function productsToCsv(products: Product[]): string {
  const rows = [[...PRODUCT, ...OPTION].join(',')];
  for (const p of products) for (const [key, v] of Object.entries(p.variants)) {
    const own = p as unknown as Record<string, unknown>, option = v as unknown as Record<string, unknown>;
    rows.push([...PRODUCT.map(f => quote(own[f])), quote(key), ...OPTION.slice(1).map(f => quote(option[f]))].join(','));
  }
  return rows.join('\r\n');
}

/** Splits CSV text into rows of cells, following quoted cells across commas and line breaks. */
function cells(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; continue; }
    if (c === '"') quoted = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}

export function csvToProducts(text: string): { products: Record<string, unknown>[] } | { error: string } {
  const rows = cells(text.startsWith(BOM) ? text.slice(1) : text);
  if (rows.length < 2) return { error: 'The file has no rows.' };
  const head = rows[0].map(h => h.trim());
  if (!head.includes('id') && !head.includes('title')) return { error: 'The first row must name the columns, with at least id or title.' };
  const byId = new Map<string, Record<string, unknown>>();
  const flag = (v: string) => /^(true|yes|1)$/i.test(v.trim());
  rows.slice(1).forEach((r, n) => {
    const get = (name: string) => { const i = head.indexOf(name); if (i < 0) return undefined; const v = r[i] ?? ''; return v.startsWith("'") && risky.test(v.slice(1)) ? v.slice(1) : v; };
    const id = get('id')?.trim() || 'new-' + (get('slug') || get('title') || n);
    const product = byId.get(id) ?? (get('id')?.trim() ? { id } : {}) as Record<string, unknown>;
    for (const f of PRODUCT) { const v = get(f); if (v === undefined || f === 'id') continue; product[f] = ['isBestSeller', 'isFeatured', 'isHotSelling'].includes(f) ? flag(v) : v; }
    const key = get('option')?.trim();
    if (key) {
      const variant: Record<string, unknown> = {};
      for (const f of OPTION.slice(1)) { const v = get(f); if (v === undefined || f === 'priceInr') continue; variant[f] = f === 'inStock' ? flag(v) : v.trim(); }
      product.variants = { ...((product.variants as object | undefined) ?? {}), [key]: variant };
    }
    byId.set(id, product);
  });
  return { products: [...byId.values()] };
}
