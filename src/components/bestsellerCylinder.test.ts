import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INITIAL_PRODUCTS } from '../catalog/products';
import { advanceCylinder, dragDegrees, normalizeAngle, drumGeometry, stripPose } from './bestsellerMotion';
import { bestsellerArtwork } from './bestsellerArtwork';

test('automatic rotation moves right to left and crosses the seam without reversing', () => {
  assert.equal(normalizeAngle(-1), 359);
  assert.equal(normalizeAngle(721), 1);
  const result = advanceCylinder(1, -7, 1, true);
  assert.equal(result.angle, 354);
  assert.equal(result.velocity, -7);
});

test('release momentum is frame-rate independent and converges to automatic rotation', () => {
  const simulate = (fps: number) => {
    let state = { angle: 30, velocity: -120 };
    for (let frame = 0; frame < fps * 3; frame++) state = advanceCylinder(state.angle, state.velocity, 1 / fps, true);
    return state;
  };
  const slow = simulate(30), fast = simulate(120);
  assert.ok(Math.abs(slow.angle - fast.angle) < 0.00001);
  assert.ok(Math.abs(slow.velocity + 7) < 0.01);
  assert.ok(Math.abs(slow.velocity - fast.velocity) < 0.00001);
  assert.ok(dragDegrees(-100, 390) < dragDegrees(-100, 1440));
});

test('the interaction grace period damps momentum without starting auto-rotation', () => {
  assert.deepEqual(advanceCylinder(42, 0, 1, false), { angle: 42, velocity: 0 });
  const result = advanceCylinder(42, 100, 1, false);
  assert.ok(result.angle > 42 && result.velocity > 0 && result.velocity < 3);
});

test('six dedicated fronts embed the exact original bytes and retain proportions and transparency', () => {
  for (const product of INITIAL_PRODUCTS.filter(p => p.isBestSeller).slice(0, 6)) {
    const asset = bestsellerArtwork(product);
    assert.match(asset.src, /^\/assets\/home-bestsellers\/.+\.svg$/);
    const svg = readFileSync(new URL(`../../public${asset.src}`, import.meta.url), 'utf8');
    const original = readFileSync(new URL(`../../public${product.imageUrl}`, import.meta.url));
    const embedded = /data:image\/webp;base64,([A-Za-z0-9+/=]+)/.exec(svg)?.[1];
    assert.ok(embedded);
    assert.deepEqual(Buffer.from(embedded, 'base64'), original);
    assert.match(svg, /<use xlink:href="#original" x="38" y="38"\/>/);
    assert.match(svg, /id="shadow"/);
    assert.doesNotMatch(svg, /<rect[^>]+x="0"[^>]+y="0"/);
    assert.equal((svg.match(/data:image\/webp/g) || []).length, 1);
  }
});

test('changed and newly curated images use live media instead of a stale dedicated asset', () => {
  const product = INITIAL_PRODUCTS[0];
  assert.equal(bestsellerArtwork({ ...product, imageUrl: '/new-art.webp' }).src, '/new-art.webp');
  assert.equal(bestsellerArtwork({ ...product, slug: 'new-product' }).src, product.imageUrl);
});

test('drum spans the viewport and its tilted axis projects a low centre and rising sides', () => {
  for (const width of [320, 390, 1280, 1920]) {
    const { radius, rise, tilt, perspective } = drumGeometry(width);
    const projectedRadius = radius / Math.sqrt(1 + 2 * radius / perspective);
    assert.ok(projectedRadius * 2 >= width);
    assert.ok(tilt > 0 && tilt < 25);
    assert.ok(Math.abs(radius * Math.sin(tilt * Math.PI / 180) - rise) < 1e-8);
  }
});

test('canvas pieces follow the drum surface and turn through a complete revolution', () => {
  const { radius } = drumGeometry(390);
  for (const offset of [-60, -30, 0, 30, 60, radius * Math.PI * 2]) {
    const pose = stripPose(offset, radius);
    assert.ok(Math.abs(Math.hypot(pose.x, pose.z + radius) - radius) < 1e-8);
    assert.ok(Math.abs(pose.yaw - offset / radius * 180 / Math.PI) < 1e-8);
  }
});
