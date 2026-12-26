// bagabay.com/wishtovishnuji: a small website of its own inside the shop. Vishnu rises from the cosmic ocean in 3D, a visitor writes a wish, and he answers.
// Its files live in public/wishtovishnuji and come from the repository "wish-to-vishnuji" (tools/update_wish_page.mjs copies them).
// Nothing of the shop runs on this page: no app, no database, no tracking. A wish never leaves the browser, and the policy below makes the browser enforce it:
// the page may only read its own files, and its form may not be sent anywhere.
export const WISH_PATH = '/wishtovishnuji';
// The first address (with hyphens) and other ways to write it lead to the one above.
const SPELLINGS = /^\/wish-?to-?vishnu(?:-?ji)?(?=\/|$)/i;
const FILE = /^\/wishtovishnuji\/[\w-]+\.(?:js|css|bin|png|jpg|mp3|txt)$/;
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'self'";

export const isWishPath = (path: string) => SPELLINGS.test(path);

/** The page itself, one of its files, a redirect to the one address, or null when there is no such file. */
export async function wishPage(request: Request, url: URL, assets: { fetch(request: Request): Promise<Response> }): Promise<Response | null> {
  if (url.pathname !== WISH_PATH) {
    const right = url.pathname.replace(SPELLINGS, WISH_PATH).replace(/\/(?:index\.html?)?$/i, '');
    if (right !== url.pathname) return Response.redirect(url.origin + right + url.search, 301);
    if (!FILE.test(url.pathname)) return null;
    const file = await assets.fetch(request);
    // A missing file answers with the shell of the shop (single page application), so HTML means: not there.
    return file.status !== 304 && (!file.ok || (file.headers.get('content-type') ?? '').includes('text/html')) ? null : file;
  }
  let html = '';
  for (const file of ['/', '/index.html']) {          // both names of the built page; the shell of the shop (without the wish form) means: not built
    const page = await assets.fetch(new Request(new URL(WISH_PATH + file, url), { method: 'GET' }));
    if (page.ok && (html = await page.text()).includes('id="wish"')) break;
    html = '';
  }
  if (!html) return null;
  return new Response(request.method === 'HEAD' ? null : html, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Security-Policy': POLICY, 'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  } });
}
