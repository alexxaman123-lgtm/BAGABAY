export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function json(value: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'no-store');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');
  return Response.json(value, { status, headers: responseHeaders });
}

export async function readText(request: Request, maxBytes = 100 * 1024): Promise<string> {
  if (Number(request.headers.get('Content-Length')) > maxBytes) {
    throw new ApiError(413, 'This request is too large.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, 'A request body is required.');
  let bytes = 0;
  let text = '';
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new ApiError(413, 'This request is too large.');
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export async function readBody<T extends object>(request: Request, maxBytes?: number): Promise<T> {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(415, 'Send this request as JSON.');
  }
  const text = await readText(request, maxBytes);
  try {
    const parsed = JSON.parse(text) as T;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    // Invalid JSON receives the same response as an invalid JSON object.
  }
  throw new ApiError(400, 'Send a valid JSON object.');
}
