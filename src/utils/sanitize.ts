/**
 * Shared client + server input sanitization and safe URL validation utilities.
 * Strips HTML angle brackets, ASCII control bytes, and blocks unsafe URL schemes
 * or path traversal sequences.
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const MULTILINE_CONTROL_CHARS_RE = /[\u0000-\u0009\u000B-\u001F\u007F]/g;
const ANGLE_BRACKETS_RE = /[<>]/g;

export function sanitizeText(value: unknown, maxLength = 200): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(ANGLE_BRACKETS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultilineText(value: unknown, maxLength = 1000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(MULTILINE_CONTROL_CHARS_RE, ' ')
    .replace(ANGLE_BRACKETS_RE, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmail(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(CONTROL_CHARS_RE, '')
    .replace(ANGLE_BRACKETS_RE, '')
    .trim()
    .toLowerCase()
    .slice(0, 120);
}

export function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(-10);
}

export function sanitizePinCode(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(0, 6);
}

export function sanitizeSku(value: unknown): string {
  if (typeof value !== 'string') return '';
  const sku = value.trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(sku) ? sku : '';
}

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::'
  ) {
    return true;
  }

  // IPv6 link-local / unique-local / IPv4-mapped loopback
  if (/^(fe80|fc|fd):/i.test(host) || host.startsWith('::ffff:')) {
    return true;
  }

  // IPv4 private, loopback, link-local / cloud metadata ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true; // AWS/GCP/Azure metadata endpoint
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }

  return false;
}

/**
 * Validates product image URLs to prevent XSS (blocks javascript:, data:, vbscript:),
 * path traversal (blocks '..'), and internal network probing (blocks private/loopback hosts).
 */
export function validateSafeImageUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (trimmed.includes('..') || CONTROL_CHARS_RE.test(trimmed)) return false;

  if (/^\/assets\/(?:aistudio|designs|mockups|canvas-3q|journal)\/[a-z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(trimmed)) return true;
  if (/^\/assets\/[a-z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(trimmed)) return true;
  if (/^\/src\/assets\/images\/[a-z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(trimmed)) return true;
  if (/^\/uploads\/[a-z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(trimmed)) return true;
  if (/^slot:[a-z0-9-]+$/i.test(trimmed)) return true;
  if (/^svg:[a-z0-9-]+$/i.test(trimmed)) return true;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}
