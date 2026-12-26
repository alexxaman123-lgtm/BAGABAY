import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateCustomersFromOrders,
  buildQikinkOrderPayload,
  calculateOrderTotals,
  generateQikinkOrderNumber,
  validateSafeImageUrl,
  validateShippingAddress,
} from './commerceRules';
import { INITIAL_PRODUCTS } from '../catalog/products';
import { upgradeCanvas } from '../catalog/canvasOptions';
import type { Order, Product } from '../types/commerce';

const sampleProducts: Product[] = [
  {
    id: 'prod-leo',
    slug: 'solar-leo-sovereign',
    title: 'Solar Leo Sovereign',
    subtitle: 'Sunburst Lion & Zodiac Lines',
    zodiacSign: 'Leo',
    category: 'Astrological Artworks',
    description: 'In-house astrological poster.',
    paperSpec: '300 GSM Archival Matte',
    imageUrl: 'slot:astrology-navagraha',
    isInHouseExclusive: true,
    isFeatured: true,
    isBestSeller: true,
    isHotSelling: false,
    status: 'active',
    createdAt: '2026-12-01T10:00:00.000Z',
    variants: {
      '8x12': {
        size: '8x12',
        label: '8×12 in',
        dimensionsCm: '20.3 × 30.5 cm',
        priceInr: 599,
        qikinkSku: 'BB-LEO-8X12',
        inStock: true,
      },
      '16x20': {
        size: '16x20',
        label: '16×20 in',
        dimensionsCm: '40.6 × 50.8 cm',
        priceInr: 1299,
        qikinkSku: 'BB-LEO-16X20',
        inStock: true,
      },
      '20x30': {
        size: '20x30',
        label: '20×30 in',
        dimensionsCm: '50.8 × 76.2 cm',
        priceInr: 1999,
        qikinkSku: 'BB-LEO-20X30',
        inStock: true,
      },
    },
  },
];

test('calculateOrderTotals includes delivery in the listed price below ₹1499', () => {
  const result = calculateOrderTotals(
    [{ productId: 'prod-leo', size: '8x12', quantity: 1 }],
    sampleProducts
  );
  assert.equal(result.subtotalInr, 599);
  assert.equal(result.discountInr, 0);
  assert.equal(result.shippingInr, 0);
  assert.equal(result.totalInr, 599);
});

test('calculateOrderTotals charges exactly ₹1 for a ₹1 canvas', () => {
  const canvas: Product = {
    ...sampleProducts[0],
    variants: {
      ...sampleProducts[0].variants,
      '8x12': { ...sampleProducts[0].variants['8x12'], priceInr: 1 },
    },
  };
  const result = calculateOrderTotals(
    [{ productId: canvas.id, size: '8x12', quantity: 1 }],
    [canvas]
  );
  assert.equal(result.subtotalInr, 1);
  assert.equal(result.discountInr, 0);
  assert.equal(result.shippingInr, 0);
  assert.equal(result.totalInr, 1);
});

test('generateQikinkOrderNumber stays strictly <= 15 characters', () => {
  const orderNumber = generateQikinkOrderNumber(42, new Date('2026-12-04T12:00:00Z'));
  assert.ok(orderNumber.length <= 15);
  assert.equal(orderNumber, 'BB2612040042');
});

test('buildQikinkOrderPayload formats numeric values strictly as strings for live fulfillment', () => {
  const order: Order = {
    id: 'ord-1',
    orderNumber: 'BB2612040001',
    createdAt: '2026-12-04T12:00:00Z',
    gateway: 'Prepaid',
    status: 'pending',
    items: [
      {
        productId: 'prod-leo',
        title: 'Solar Leo Sovereign',
        size: '20x30',
        sku: 'BB-LEO-20X30',
        unitPriceInr: 1999,
        quantity: 2,
        lineTotalInr: 3998,
        imageUrl: 'slot:astrology-navagraha',
      },
    ],
    subtotalInr: 3998,
    discountInr: 600,
    shippingInr: 0,
    totalInr: 3398,
    shippingAddress: {
      firstName: 'Aarav',
      lastName: 'Mehta',
      email: 'AARAV@example.com',
      phone: '+91 98765-43210',
      address1: '14 Bandra West',
      address2: 'Near Pali Hill',
      city: 'Mumbai',
      province: 'Maharashtra',
      zip: '400050',
      countryCode: 'IN',
    },
    qikinkSyncState: 'not_synced',
  };

  const livePayload = buildQikinkOrderPayload(order, 'live');
  assert.equal(typeof livePayload.total_order_value, 'string');
  assert.equal(livePayload.total_order_value, '3398');
  assert.equal(livePayload.line_items[0].quantity, '2');
  assert.equal(livePayload.line_items[0].price, '1999');
  assert.equal(livePayload.line_items[0].search_from_my_products, 1);
  assert.equal(livePayload.shipping_address.phone, '9876543210');
  assert.equal(livePayload.shipping_address.email, 'aarav@example.com');

});

test('validateShippingAddress rejects bad PIN codes and accepts valid Indian addresses', () => {
  assert.notEqual(
    validateShippingAddress({
      firstName: 'Riya',
      lastName: 'Kapoor',
      email: 'riya@example.com',
      phone: '9876543210',
      address1: '22 Indiranagar',
      city: 'Bengaluru',
      province: 'Karnataka',
      zip: '5600',
    }),
    null
  );

  assert.equal(
    validateShippingAddress({
      firstName: 'Riya',
      lastName: 'Kapoor',
      email: 'riya@example.com',
      phone: '9876543210',
      address1: '22 Indiranagar 100ft Rd',
      address2: '',
      city: 'Bengaluru',
      province: 'Karnataka',
      zip: '560038',
      countryCode: 'IN',
    }),
    null
  );
});

test('validateSafeImageUrl blocks javascript/data schemes and allows slots, uploads & https', () => {
  assert.equal(validateSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(validateSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(validateSafeImageUrl('http://insecure.example/a.jpg'), false);
  assert.equal(validateSafeImageUrl('/uploads/../secret.png'), false);
  assert.equal(validateSafeImageUrl('/uploads/design-123.png'), true);
  assert.equal(validateSafeImageUrl('slot:god-ganesha'), true);
  assert.equal(validateSafeImageUrl('https://cdn.bagabay.in/prints/aries.jpg'), true);
});

test('aggregateCustomersFromOrders combines repeat customer spend', () => {
  const baseOrder: Order = {
    id: 'o1',
    orderNumber: 'BB2612040001',
    createdAt: '2026-12-03T10:00:00Z',
    gateway: 'Prepaid',
    status: 'shipped',
    items: [],
    subtotalInr: 1299,
    discountInr: 0,
    shippingInr: 99,
    totalInr: 1398,
    shippingAddress: {
      firstName: 'Neha',
      lastName: 'Sharma',
      email: 'neha@example.com',
      phone: '9811223344',
      address1: '45 Hauz Khas',
      address2: '',
      city: 'New Delhi',
      province: 'Delhi',
      zip: '110016',
      countryCode: 'IN',
    },
    qikinkSyncState: 'synced_sandbox',
  };

  const customers = aggregateCustomersFromOrders([
    baseOrder,
    { ...baseOrder, id: 'o2', orderNumber: 'BB2612040002', totalInr: 1999, createdAt: '2026-12-04T11:00:00Z' },
  ]);

  assert.equal(customers.length, 1);
  assert.equal(customers[0].ordersCount, 2);
  assert.equal(customers[0].totalSpentInr, 3397);
});

test('bundled INITIAL_PRODUCTS catalog ships all 58 active canvases with pure designs plus 4 sleek stretched-canvas mockups each', () => {
  assert.equal(INITIAL_PRODUCTS.length, 58);
  assert.equal(INITIAL_PRODUCTS.filter((p) => p.status === 'active').length, 58);
  assert.equal(INITIAL_PRODUCTS.filter((p) => p.isFeatured).length, 8);
  const publicDir = path.resolve(process.cwd(), 'public');
  for (const product of INITIAL_PRODUCTS) {
    assert.ok(
      product.imageUrl.startsWith('/assets/designs/'),
      `Expected pure design image on homepage for ${product.id}`
    );
    assert.ok(
      fs.existsSync(path.join(publicDir, product.imageUrl.replace(/^\//, ''))),
      `Missing design asset file for ${product.id}: ${product.imageUrl}`
    );
    assert.equal(
      validateSafeImageUrl(product.imageUrl),
      true,
      `validateSafeImageUrl rejected design URL for ${product.id}`
    );

    const mockups: Array<[string, string | undefined]> = [
      ['studioAngleUrl', product.studioAngleUrl],
      ['studioCloseupUrl', product.studioCloseupUrl],
      ['roomMockupUrl', product.roomMockupUrl],
      ['roomMockup2Url', product.roomMockup2Url],
    ];
    for (const [field, url] of mockups) {
      assert.ok(
        url && url.startsWith('/assets/mockups/'),
        `Expected ${field} mockup path for ${product.id}`
      );
      assert.ok(
        fs.existsSync(path.join(publicDir, url.replace(/^\//, ''))),
        `Missing ${field} asset file for ${product.id}: ${url}`
      );
      assert.equal(
        validateSafeImageUrl(url),
        true,
        `validateSafeImageUrl rejected ${field} URL for ${product.id}`
      );
    }

    const options = Object.values(product.variants);
    const expectedOptions = { square: 21, portrait: 16, landscape: 14 } as const;
    assert.equal(options.length, expectedOptions[product.canvasFamily!]);
    assert.ok(options.every(v => v.qikinkSku === '' && v.inStock === (v.fulfillmentProvider === 'supplier')));
  }
});

test('square options keep colour, size, supplier mapping and delivered margin together', () => {
  const product = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'square')!;
  const keys = ['36x36-box-gold', '36x36-box-black'] as const;
  const totals = calculateOrderTotals(keys.map(size => ({ productId: product.id, size, quantity: 1 })), [product]);
  assert.equal(totals.items.length, 2);
  assert.ok(totals.items.every(v => v.fulfillmentProvider === 'supplier' && !v.sku));
  assert.notEqual(totals.items[0].variantLabel, totals.items[1].variantLabel);
  assert.equal(totals.shippingInr, 0);
  assert.ok(!product.variants['20x30'] && !product.variants['36x36-stretched-gold']);
});

test('white frames cost what the same frame costs in black or gold, and reach products stored before there were any', () => {
  for (const product of INITIAL_PRODUCTS) for (const [key, variant] of Object.entries(product.variants)) if (key.endsWith('-white')) for (const colour of ['black', 'gold']) {
    const same = product.variants[key.replace('white', colour)];
    assert.deepEqual([variant.priceInr, variant.mrpInr, variant.inStock, variant.fulfillmentProvider], [same.priceInr, same.mrpInr, same.inStock, same.fulfillmentProvider], product.title + ' ' + key);
    assert.equal(variant.label, same.label.replace(colour === 'gold' ? 'Gold' : 'Black', 'White'));
  }
  const fresh = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'portrait')!, plain = Object.fromEntries(Object.entries(fresh.variants).filter(([key]) => !key.endsWith('-white')));
  const stored = { ...fresh, variants: { ...plain, '20x30-box-black': { ...plain['20x30-box-black'], customPriceInr: 5555, supplierSku: 'S-1' }, '24x36-floater-black': { ...plain['24x36-floater-black'], inStock: false }, '24x36-floater-gold': { ...plain['24x36-floater-gold'], inStock: false } } };
  const upgraded = upgradeCanvas(stored, fresh);
  assert.deepEqual(Object.keys(upgraded.variants), Object.keys(fresh.variants), 'same options in the same order');
  for (const [key, variant] of Object.entries(stored.variants)) assert.equal(upgraded.variants[key], variant, key + ' is untouched');
  assert.equal(upgraded.variants['24x36-box-white'].inStock, true);
  assert.equal(upgraded.variants['24x36-floater-white'].inStock, false, 'not offered while the same frame is sold out in every colour');
  assert.equal(calculateOrderTotals([{ productId: fresh.id, size: '24x36-box-white', quantity: 1 }], [upgraded]).totalInr, 7999);
});

test('mixed orders send only Qikink lines and their share of the paid total to Qikink', () => {
  const rect = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'portrait')!;
  const square = INITIAL_PRODUCTS.find(p => p.canvasFamily === 'square')!;
  const product = { ...rect, variants: { ...rect.variants, '20x30': { ...rect.variants['20x30'], qikinkSku: 'v-rect', inStock: true } } };
  const totals = calculateOrderTotals([{ productId: rect.id, size: '20x30', quantity: 1 },
    { productId: square.id, size: '36x36-floater-gold', quantity: 1 }], [product, square]);
  const order: Order = { ...totals, id: 'mixed-fixture', createdAt: '2026-12-12T12:00:00Z', status: 'pending',
    qikinkSyncState: 'not_synced', orderNumber: 'BB123', gateway: 'Prepaid', shippingAddress: {
    firstName:'Test', lastName:'Buyer', address1:'Sample street', address2:'', city:'Pune', zip:'411001', phone:'9999999999', email:'sample@example.com', province:'Maharashtra', countryCode:'IN'
  } };
  const payload = buildQikinkOrderPayload(order, 'live');
  assert.deepEqual(payload.line_items.map(i => i.sku), ['v-rect']);
  assert.equal(+payload.total_order_value, Math.round(totals.totalInr * totals.items[0].lineTotalInr / totals.subtotalInr));
});

