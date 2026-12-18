/** Only coarse channel names enter checkout. Never keep query strings, referral URLs or click IDs. */
export const channels = ['Instagram', 'Google', 'Facebook', 'WhatsApp', 'Pinterest', 'YouTube', 'Email', 'Direct', 'Referral', 'Other campaign'] as const;
export type Channel = typeof channels[number];
export const validChannel = (value: unknown): value is Channel =>
  typeof value === 'string' && channels.some(name => name === value);

export function channelFor(url: URL, referrer: string): Channel {
  const q = url.searchParams, source = q.get('utm_source')?.trim().toLowerCase();
  const tags: Record<string, Channel> = { ig:'Instagram', instagram:'Instagram', google:'Google', fb:'Facebook', facebook:'Facebook', wa:'WhatsApp', whatsapp:'WhatsApp', pinterest:'Pinterest', youtube:'YouTube', newsletter:'Email', email:'Email' };
  if (q.get('utm_medium')?.toLowerCase() === 'email') return 'Email';
  if (source) return Object.hasOwn(tags, source) ? tags[source] : 'Other campaign';
  if (q.has('gclid')) return 'Google';
  let host = '';
  try { host = new URL(referrer).hostname; } catch { /* direct */ }
  if (!host || host === url.hostname) return 'Direct';
  if (/(^|\.)google\.(com|co\.in|in)$/.test(host)) return 'Google';
  if (/(^|\.)wa\.me$/.test(host)) return 'WhatsApp';
  for (const name of ['instagram','facebook','whatsapp','pinterest','youtube']) {
    if (host === name+'.com' || host.endsWith('.'+name+'.com')) return tags[name];
  }
  return 'Referral';
}
