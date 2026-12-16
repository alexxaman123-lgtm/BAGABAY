/** Calendar days between ordering and the estimated arrival. Display only; fulfilment does not read it. */
export const DELIVERY_DAYS = 10;

/** Today plus ten calendar days, counted on the Indian calendar wherever the visitor is. */
export function estimatedDelivery(now: Date = new Date()): { label: string; iso: string } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => Number(parts.find(p => p.type === type)!.value);
  // Noon UTC on that date, so adding days can never slip across midnight.
  const date = new Date(Date.UTC(part('year'), part('month') - 1, part('day') + DELIVERY_DAYS, 12));
  return {
    label: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(date),
    iso: date.toISOString().slice(0, 10),
  };
}
