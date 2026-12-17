// Keep ASSETS behind the Worker. Only built browser files and display media
// have public URLs. Source, source maps, dotfiles and backups have no route.
export function assetKind(path: string) {
  if (/^\/assets\/AdminCrmView-[\w-]+\.js$/.test(path)) return 'crm';
  if (/^\/assets\/[\w-]+\.(js|css)$/.test(path)) return 'bundle';
  if (/^\/(?:assets|src\/assets\/images)\/(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|avif|svg|gif)$/i.test(path)
    || path === '/favicon.svg') return 'image';
  return null;
}

// Discourage direct browser downloads and off-site embeds without changing
// image URLs used by search and social previews. Headers are not DRM.
export function imageNavigation(request: Request) {
  const dest = request.headers.get('Sec-Fetch-Dest');
  return request.headers.get('Sec-Fetch-Mode') === 'navigate' || dest === 'document' || dest === 'iframe';
}

export function offsiteImage(request: Request, url: URL) {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site !== 'same-origin';
  const ref = request.headers.get('Referer');
  if (!ref) {
    // Keep in-page loads on older browsers and verified search/social previews working.
    const category = (request as Request & { cf?: { verifiedBotCategory?: string } }).cf?.verifiedBotCategory;
    const preview = category === 'Page Preview' || category === 'Search Engine Crawler';
    return !preview && !/^image\//i.test(request.headers.get('Accept') ?? '');
  }
  try { return new URL(ref).origin !== url.origin; } catch { return true; }
}

export function protectedAsset(response: Response, privateFile: boolean) {
  const result = new Response(response.body, response);
  result.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  result.headers.delete('Access-Control-Allow-Origin');
  if (privateFile) {
    result.headers.set('Cache-Control', 'private, no-store');
  } else {
    result.headers.append('Vary', 'Sec-Fetch-Site, Sec-Fetch-Mode, Sec-Fetch-Dest, Accept');
  }
  return result;
}
