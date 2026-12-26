import { percentOff } from '../catalog/pricing';
import type { SizeVariant } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';
import './Mrp.css';

/** The MRP, crossed out, to stand beside a price. `full` also names it and says how much is off. Nothing without a discount. */
export function Mrp({ variant, quantity = 1, full = false }: { variant: Pick<SizeVariant, 'priceInr' | 'mrpInr'>; quantity?: number; full?: boolean }) {
  const off = percentOff(variant.priceInr, variant.mrpInr);
  if (!off) return null;
  return <>{' '}<s className="mrp"><span className={full ? undefined : 'sr-only'}>MRP </span>{formatInr(variant.mrpInr! * quantity)}</s>{full && <>{' '}<b className="mrp-off">{off}% off</b></>}</>;
}
