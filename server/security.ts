import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { sanitizeEmail, sanitizePhone } from '../src/utils/sanitize';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const MAX_TRACKED_KEYS = 10_000;

export function getClientIp(req: Request): string {
  const ip = (req.ip || req.socket?.remoteAddress || 'unknown').trim();
  return ip.slice(0, 80);
}

/**
 * Memory-bounded fixed-window rate limiter middleware with automatic expiry pruning.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateBucket>();

  function pruneExpired(now: number): void {
    for (const [k, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(k);
      }
    }
    // Hard cap against memory exhaustion from spoofed IPs
    if (buckets.size > MAX_TRACKED_KEYS) {
      const overflow = buckets.size - MAX_TRACKED_KEYS;
      let removed = 0;
      for (const k of buckets.keys()) {
        buckets.delete(k);
        removed += 1;
        if (removed >= overflow) break;
      }
    }
  }

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    if (buckets.size > 500) {
      pruneExpired(now);
    }

    const key = `${options.keyPrefix}:${getClientIp(req)}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - 1)));
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, options.maxRequests - existing.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (existing.count > options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error:
          options.message ||
          `Too many requests. Please wait ${retryAfterSec} seconds before trying again.`,
      });
      return;
    }

    next();
  };
}

/**
 * Parses configured CORS origins from environment variables (ALLOWED_ORIGINS + APP_URL).
 */
export function parseAllowedOrigins(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const origins = new Set<string>();
  const rawList = [env.ALLOWED_ORIGINS || '', env.APP_URL || '']
    .join(',')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  for (const candidate of rawList) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore placeholder or malformed URLs (e.g. "MY_APP_URL")
    }
  }

  return origins;
}

/**
 * Checks whether an incoming Origin header is permitted (same-origin or in explicit allowlist).
 */
export function isOriginAllowed(
  origin: string | undefined,
  hostHeader: string | undefined,
  allowedOrigins: Set<string>
): boolean {
  if (!origin) return true; // Same-origin non-CORS or server-to-server requests
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    return false;
  }

  if (allowedOrigins.has(parsedOrigin.origin)) {
    return true;
  }

  if (hostHeader) {
    const normalizedHost = hostHeader.split(',')[0].trim().toLowerCase();
    if (parsedOrigin.host.toLowerCase() === normalizedHost) {
      return true;
    }
  }

  return false;
}

/**
 * Strict CORS middleware for /api/* routes (no wildcard '*' on authenticated endpoints).
 */
export function createCorsMiddleware(allowedOrigins: Set<string>) {
  return function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : req.headers.host;

    res.setHeader('Vary', 'Origin');

    if (origin) {
      if (!isOriginAllowed(origin, forwardedHost, allowedOrigins)) {
        res.status(403).json({ error: 'Cross-origin request blocked by CORS policy.' });
        return;
      }

      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}

/**
 * Applies defensive HTTP security headers without breaking iframe preview embedding.
 */
export function createSecurityHeadersMiddleware(isProd: boolean) {
  const prodCsp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https: data: blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');

  const devCsp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https: data: blob:",
    "connect-src 'self' ws: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  return function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', isProd ? prodCsp : devCsp);

    const forwardedProto = req.headers['x-forwarded-proto'];
    if (isProd || req.secure || forwardedProto === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    next();
  };
}

/**
 * Verifies binary image magic bytes to block disguised HTML/SVG/script polyglots.
 */
export function verifyImageMagicBytes(buffer: Buffer, mime: string): boolean {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  if (mime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mime === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Ensures customers can only inspect their own order by matching either
 * the order's registered email address or 10-digit mobile number.
 */
export function verifyOrderOwnership(
  orderEmail: string,
  orderPhone: string,
  suppliedContact: string
): boolean {
  const cleanedRaw = suppliedContact.trim();
  if (!cleanedRaw || cleanedRaw.length > 120) return false;

  const expectedEmail = sanitizeEmail(orderEmail);
  const expectedPhone = sanitizePhone(orderPhone);

  if (cleanedRaw.includes('@')) {
    const candidateEmail = sanitizeEmail(cleanedRaw);
    if (!candidateEmail || !expectedEmail) return false;
    return timingSafeStringEqual(candidateEmail, expectedEmail);
  }

  const candidatePhone = sanitizePhone(cleanedRaw);
  if (candidatePhone.length !== 10 || expectedPhone.length !== 10) return false;
  return timingSafeStringEqual(candidatePhone, expectedPhone);
}

/**
 * Validates admin password strength and upper length bound (prevents scrypt CPU DoS).
 */
export function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string') {
    return 'Please enter a valid password.';
  }
  if (password.length < 10) {
    return 'Choose an admin password of at least 10 characters.';
  }
  if (password.length > 128) {
    return 'Admin password must be 128 characters or fewer.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Admin password must include at least one letter and one number.';
  }
  return null;
}
