import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import {
  createRateLimiter,
  isOriginAllowed,
  parseAllowedOrigins,
  validateStrongPassword,
  verifyImageMagicBytes,
  verifyOrderOwnership,
} from './security';
import {
  hashPassword,
  issueAdminToken,
  revokeAdminToken,
  verifyAdminToken,
  verifyPasswordHash,
} from './store';
import {
  sanitizeEmail,
  sanitizePhone,
  sanitizeSku,
  sanitizeText,
  validateSafeImageUrl,
} from '../src/utils/sanitize';

test('sanitize helpers strip HTML brackets, control bytes, and enforce max lengths', () => {
  assert.equal(sanitizeText('<script>alert(1)</script>  Aarav\u0000', 60), 'scriptalert(1)/script Aarav');
  assert.equal(sanitizeText('a'.repeat(200), 40).length, 40);
  assert.equal(sanitizeEmail('  USER@Example.IN\r\n'), 'user@example.in');
  assert.equal(sanitizePhone('+91 98765-43210'), '9876543210');
  assert.equal(sanitizeSku('bb-shv-20x30!<script>'), '');
  assert.equal(sanitizeSku('v-MixedCase_123'), 'v-MixedCase_123');
});

test('validateSafeImageUrl blocks XSS, path traversal, credentials, and private/metadata hosts', () => {
  assert.equal(validateSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(validateSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(validateSafeImageUrl('/src/assets/../../etc/passwd'), false);
  assert.equal(validateSafeImageUrl('/uploads/../bagabay-store.json'), false);
  assert.equal(validateSafeImageUrl('https://127.0.0.1/image.png'), false);
  assert.equal(validateSafeImageUrl('https://localhost:3000/img.png'), false);
  assert.equal(validateSafeImageUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(validateSafeImageUrl('https://10.0.0.5/internal.png'), false);
  assert.equal(validateSafeImageUrl('https://user:pass@cdn.bagabay.com/a.png'), false);

  // Valid assets
  assert.equal(validateSafeImageUrl('/assets/aistudio/shiv_ji_2_738bda76.webp'), true);
  assert.equal(validateSafeImageUrl('/uploads/design-1234.webp'), true);
  assert.equal(validateSafeImageUrl('https://cdn.bagabay.com/prints/shiva.webp'), true);
  assert.equal(validateSafeImageUrl('slot:god-ganesha'), true);
});

test('verifyImageMagicBytes blocks disguised HTML/JS payloads and accepts valid PNG/JPEG/WEBP', () => {
  const fakePng = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  assert.equal(verifyImageMagicBytes(fakePng, 'image/png'), false);
  assert.equal(verifyImageMagicBytes(fakePng, 'image/jpeg'), false);
  assert.equal(verifyImageMagicBytes(fakePng, 'image/webp'), false);

  const realPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  assert.equal(verifyImageMagicBytes(realPng, 'image/png'), true);
  assert.equal(verifyImageMagicBytes(realPng, 'image/jpeg'), false);

  const realJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  assert.equal(verifyImageMagicBytes(realJpeg, 'image/jpeg'), true);

  const realWebp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');
  assert.equal(verifyImageMagicBytes(realWebp, 'image/webp'), true);
});

test('verifyOrderOwnership enforces email or 10-digit phone ownership', () => {
  assert.equal(verifyOrderOwnership('ananya@example.in', '9820411290', 'ANANYA@example.in'), true);
  assert.equal(verifyOrderOwnership('ananya@example.in', '9820411290', '+91 98204-11290'), true);
  assert.equal(verifyOrderOwnership('ananya@example.in', '9820411290', 'stranger@example.in'), false);
  assert.equal(verifyOrderOwnership('ananya@example.in', '9820411290', '9820411291'), false);
  assert.equal(verifyOrderOwnership('ananya@example.in', '9820411290', ''), false);
});

test('CORS origin allowlist allows same-origin and configured origins while rejecting unknown origins', () => {
  const allowed = parseAllowedOrigins({
    APP_URL: 'https://bagabay.com',
    ALLOWED_ORIGINS: 'https://www.bagabay.com, https://shop.bagabay.com',
  });

  assert.equal(isOriginAllowed(undefined, 'bagabay.com', allowed), true);
  assert.equal(isOriginAllowed('https://bagabay.com', 'api.other.com', allowed), true);
  assert.equal(isOriginAllowed('https://www.bagabay.com', 'api.other.com', allowed), true);
  assert.equal(isOriginAllowed('http://localhost:3000', 'localhost:3000', allowed), true);
  assert.equal(isOriginAllowed('https://evil-attacker.example', 'bagabay.com', allowed), false);
  assert.equal(isOriginAllowed('javascript://bagabay.com', 'bagabay.com', allowed), false);
});

test('rate limiter blocks excess requests with HTTP 429 and Retry-After header', () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    keyPrefix: 'test-limit',
  });

  let statusCode = 200;
  const headers: Record<string, string> = {};
  let nextCount = 0;

  const mockReq = { ip: '203.0.113.10' } as Request;
  const mockRes = {
    setHeader(k: string, v: string) {
      headers[k] = v;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Response;

  limiter(mockReq, mockRes, () => {
    nextCount += 1;
  });
  limiter(mockReq, mockRes, () => {
    nextCount += 1;
  });
  limiter(mockReq, mockRes, () => {
    nextCount += 1;
  });

  assert.equal(nextCount, 2);
  assert.equal(statusCode, 429);
  assert.ok(Number(headers['Retry-After']) >= 1);
});

test('scrypt password hashing and token revocation work with strong password rules', () => {
  assert.notEqual(validateStrongPassword('short1'), null);
  assert.notEqual(validateStrongPassword('alllettersonly'), null);
  assert.notEqual(validateStrongPassword('12345678901'), null);
  assert.equal(validateStrongPassword('BagaBay2026!'), null);

  const hashed = hashPassword('BagaBay2026!');
  assert.ok(hashed.startsWith('scrypt$32768$8$1$'));
  assert.equal(verifyPasswordHash('BagaBay2026!', hashed), true);
  assert.equal(verifyPasswordHash('WrongPass123', hashed), false);

  const { token } = issueAdminToken();
  assert.equal(verifyAdminToken(token), true);
  revokeAdminToken(token);
  assert.equal(verifyAdminToken(token), false);
});

