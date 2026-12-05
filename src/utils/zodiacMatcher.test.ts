import test from 'node:test';
import assert from 'node:assert/strict';
import { ZODIAC_SIGNS } from '../data/zodiacSigns';
import {
  computeWheelRotationDeg,
  matchProductsForZodiac,
  shortestAngleDelta,
} from './zodiacMatcher';
import type { Product } from '../types/commerce';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    slug: 'solar',
    title: 'Surya Solar Orrery',
    subtitle: 'Sun Meridian Edition',
    zodiacSign: 'Leo · Sun',
    category: 'Astrological Artworks',
    description: 'Radiant solar study.',
    paperSpec: '300 GSM Cotton',
    imageUrl: 'slot:astrology-surya',
    isInHouseExclusive: true,
    isFeatured: true,
    isBestSeller: true,
    isHotSelling: true,
    status: 'active',
    createdAt: '2026-12-01T00:00:00Z',
    variants: {
      '8x12': { size: '8x12', label: '8×12 in', dimensionsCm: '20.3 × 30.5 cm', priceInr: 699, qikinkSku: 'BB-1', inStock: true },
      '16x20': { size: '16x20', label: '16×20 in', dimensionsCm: '40.6 × 50.8 cm', priceInr: 1499, qikinkSku: 'BB-2', inStock: true },
      '20x30': { size: '20x30', label: '20×30 in', dimensionsCm: '50.8 × 76.2 cm', priceInr: 2299, qikinkSku: 'BB-3', inStock: true },
    },
  },
  {
    id: 'p2',
    slug: 'lunar',
    title: 'Lunar Eclipse Alignment',
    subtitle: 'Midnight Study',
    zodiacSign: 'Scorpio · Eclipse',
    category: 'Astrological Artworks',
    description: 'Deep eclipse chart.',
    paperSpec: '300 GSM Cotton',
    imageUrl: 'slot:astrology-rashi',
    isInHouseExclusive: true,
    isFeatured: true,
    isBestSeller: false,
    isHotSelling: true,
    status: 'active',
    createdAt: '2026-12-01T00:00:00Z',
    variants: {
      '8x12': { size: '8x12', label: '8×12 in', dimensionsCm: '20.3 × 30.5 cm', priceInr: 649, qikinkSku: 'BB-4', inStock: true },
      '16x20': { size: '16x20', label: '16×20 in', dimensionsCm: '40.6 × 50.8 cm', priceInr: 1399, qikinkSku: 'BB-5', inStock: true },
      '20x30': { size: '20x30', label: '20×30 in', dimensionsCm: '50.8 × 76.2 cm', priceInr: 2199, qikinkSku: 'BB-6', inStock: true },
    },
  },
  {
    id: 'p3',
    slug: 'yantra',
    title: 'Shri Yantra Sacred Geometry',
    subtitle: 'Vastu Proportion',
    zodiacSign: 'Taurus · Earth',
    category: 'Religious Artworks',
    description: 'Abundance geometry.',
    paperSpec: '300 GSM Cotton',
    imageUrl: 'slot:religious-shri-yantra',
    isInHouseExclusive: true,
    isFeatured: true,
    isBestSeller: true,
    isHotSelling: false,
    status: 'active',
    createdAt: '2026-12-01T00:00:00Z',
    variants: {
      '8x12': { size: '8x12', label: '8×12 in', dimensionsCm: '20.3 × 30.5 cm', priceInr: 599, qikinkSku: 'BB-7', inStock: true },
      '16x20': { size: '16x20', label: '16×20 in', dimensionsCm: '40.6 × 50.8 cm', priceInr: 1299, qikinkSku: 'BB-8', inStock: true },
      '20x30': { size: '20x30', label: '20×30 in', dimensionsCm: '50.8 × 76.2 cm', priceInr: 1999, qikinkSku: 'BB-9', inStock: true },
    },
  },
];

test('ZODIAC_SIGNS contains all 12 signs with valid star edges', () => {
  assert.equal(ZODIAC_SIGNS.length, 12);
  for (const sign of ZODIAC_SIGNS) {
    assert.ok(sign.stars.length >= 4);
    for (const [a, b] of sign.edges) {
      assert.ok(a >= 0 && a < sign.stars.length);
      assert.ok(b >= 0 && b < sign.stars.length);
    }
  }
});

test('computeWheelRotationDeg aligns each of 12 signs in 30-degree steps', () => {
  assert.equal(computeWheelRotationDeg(0), -0);
  assert.equal(computeWheelRotationDeg(3), -90);
  assert.equal(computeWheelRotationDeg(12), -0);
});

test('shortestAngleDelta always picks the shortest rotational path', () => {
  assert.equal(shortestAngleDelta(0, -330), 30);
  assert.equal(shortestAngleDelta(-330, 0), -30);
  assert.equal(shortestAngleDelta(-30, -90), -60);
});

test('matchProductsForZodiac prioritizes matching sign artworks first', () => {
  const scorpio = ZODIAC_SIGNS.find((s) => s.id === 'scorpio')!;
  const matched = matchProductsForZodiac(SAMPLE_PRODUCTS, scorpio, 2);
  assert.equal(matched[0].id, 'p2');
  assert.ok(matched.length >= 2);
});
