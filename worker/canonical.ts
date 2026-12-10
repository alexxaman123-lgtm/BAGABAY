export const SITE_HOST = 'bagabay.com';
const PROD_HOSTS = new Set([SITE_HOST, 'www.' + SITE_HOST]);

/**
 * http:// and www. requests 301 to the one URL the site declares in its
 * canonical tags: https://bagabay.com<path><query>.
 */
export function secureRedirectTarget(url: URL, method: string): string | null {
  if (method !== 'GET' && method !== 'HEAD') return null;
  if (!PROD_HOSTS.has(url.hostname)) return null;
  if (url.protocol === 'https:' && url.hostname === SITE_HOST) return null;
  return 'https://' + SITE_HOST + url.pathname + url.search;
}

/**
 * Legacy .html and .htm URLs 301 to the extensionless path the app actually
 * serves, so /about-us.html, /about-us/index.html and /about-us are one page.
 * Returns null when there is no meaningful path to keep, e.g. /.html.
 */
export function htmlRedirectTarget(pathname: string): string | null {
  if (!/\.html?$/i.test(pathname)) return null;
  const cut = pathname.lastIndexOf('/');
  const directory = pathname.slice(0, cut + 1);
  const file = pathname.slice(cut + 1).replace(/\.html?$/i, '');
  if (!file) return null;
  if (/^index$/i.test(file)) {
    const trimmed = directory.replace(/\/+$/, '');
    return trimmed || '/';
  }
  return directory + file;
}

/** Paths Cloudflare Pages resolves as files rather than as app routes. */
export function isAssetPath(pathname: string): boolean {
  return /\.[a-z0-9]+$/i.test(pathname)
    || pathname.startsWith('/assets/')
    || pathname.startsWith('/src/')
    || pathname.startsWith('/uploads/');
}
