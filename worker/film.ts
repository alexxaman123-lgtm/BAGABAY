// The film in the middle of the home page (public/assets/film, see docs/film.md).
// A browser asks for a video in parts, and an iPhone does not play it at all when it gets something else. Cloudflare's file
// server always answers with the whole file, so the parts are cut here, a small piece at a time and never the film at once.
import { FILM_FILES } from './filmFiles';

const FOLDER = '/assets/film/';
const PIECE = 256 * 1024;

interface Assets { fetch(request: Request): Promise<Response> }
type Bytes = ReadableStream<Uint8Array>;
/** Cloudflare's own: reads until the piece is full instead of handing over whatever has arrived. */
interface PatientReader { readAtLeast?(least: number, piece: Uint8Array): Promise<{ done: boolean; value?: Uint8Array }> }
/** Cloudflare's own: a stream that announces its length, so the answer carries a Content-Length. */
const Announced = (globalThis as { FixedLengthStream?: new (length: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;

export const isFilm = (path: string) => path.startsWith(FOLDER) && Object.hasOwn(FILM_FILES, path.slice(FOLDER.length));

/** The whole film, the part of it that was asked for, or null when there is no such file or another website wants to show it. */
export async function film(request: Request, assets: Assets): Promise<Response | null> {
  // Older iPhones send no such header, so only a clear answer counts.
  if (/^(?:cross|same)-site$/.test(request.headers.get('Sec-Fetch-Site') ?? '')) return null;
  const known = request.headers.get('If-None-Match');
  const whole = await assets.fetch(new Request(request.url, { headers: known ? { 'If-None-Match': known } : {} }));
  // A missing file answers with the page of the shop (single page application), so HTML means: not there.
  if (whole.status !== 304 && (!whole.ok || !whole.body || (whole.headers.get('Content-Type') ?? '').includes('text/html'))) return null;

  const headers = new Headers({ 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'same-origin' });
  // The file server does not say how long a file is, so the length comes from the list that is written with the films.
  const etag = whole.headers.get('ETag'), size = FILM_FILES[new URL(request.url).pathname.slice(FOLDER.length)];
  if (etag) headers.set('ETag', etag);
  if (whole.status === 304) return new Response(null, { status: 304, headers });

  const unchanged = request.headers.get('If-Range'), part = !unchanged || unchanged === etag ? partOf(request.headers.get('Range'), size) : null;
  if (part === 'beyond') {
    await whole.body!.cancel();
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const [first, last] = part ?? [0, size - 1], length = last - first + 1;
  headers.set('Content-Length', String(length));
  if (part) headers.set('Content-Range', `bytes ${first}-${last}/${size}`);
  const status = part ? 206 : 200;
  if (request.method === 'HEAD') { await whole.body!.cancel(); return new Response(null, { status, headers }); }
  return new Response(!part || length === size ? whole.body : cut(whole.body!, first, length), { status, headers });
}

/** First and last byte asked for. Null when it is no request for one single part, which is answered with the whole file. */
function partOf(range: string | null, size: number): [number, number] | 'beyond' | null {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? '') ?? [];
  if (!from && !to) return null;
  if (from && to && Number(to) < Number(from)) return null;
  const first = from ? Number(from) : Math.max(0, size - Number(to)), last = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return first <= last ? [first, last] : 'beyond';
}

function cut(body: Bytes, first: number, length: number): Bytes {
  const { readable, writable } = Announced ? new Announced(length) : new TransformStream<Uint8Array, Uint8Array>();
  void copy(body, first, length, writable);
  return readable;
}

async function copy(body: Bytes, skip: number, left: number, writable: WritableStream<Uint8Array>): Promise<void> {
  const reader = body.getReader({ mode: 'byob' }), patient = reader as PatientReader, writer = writable.getWriter();
  try {
    for (let room = new ArrayBuffer(PIECE); left > 0;) {
      const piece = new Uint8Array(room, 0, Math.min(PIECE, skip || left));
      const { done, value } = await (patient.readAtLeast ? patient.readAtLeast(piece.byteLength, piece) : reader.read(piece));
      if (done || !value) throw new Error('The film ended early');
      if (skip) { skip -= value.byteLength; room = value.buffer as ArrayBuffer; continue; }
      left -= value.byteLength;
      await writer.write(value);
      room = new ArrayBuffer(PIECE);
    }
    await writer.close();
  } catch (error) {
    // Also how it ends when the visitor scrolls on or leaves in the middle of a part.
    await writer.abort(error).catch(() => {});
  } finally {
    await reader.cancel().catch(() => {});
  }
}
