import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProductBody } from './product';

const base = {
  title: 'Demo Canvas', zodiacSign: 'Canvas Test', category: 'Astrological Artworks',
  imageUrl: '/assets/designs/mahadev-dhyana-stretched-canvas.webp', status: 'draft',
  variants: {
    '8x12': { priceInr: 1, qikinkSku: 'v-demo-8x12', inStock: true },
    '16x20': { priceInr: 99, qikinkSku: 'v-demo-16x20', inStock: false },
    '20x30': { priceInr: 199, qikinkSku: 'v-demo-20x30', inStock: false },
  },
};

test('admin may save a whole-rupee demo price without allowing zero or fractional prices', () => {
  const accepted = parseProductBody(base);
  assert.ok(!('error' in accepted));
  assert.equal(accepted.variants['8x12'].priceInr, 1);
  assert.equal(accepted.status, 'draft');

  for (const priceInr of [0, -1, 1.5, 100000]) {
    const rejected = parseProductBody({ ...base, variants: {
      ...base.variants, '8x12': { ...base.variants['8x12'], priceInr },
    }});
    assert.ok('error' in rejected, `price ${priceInr} should be rejected`);
  }
});
