import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INITIAL_PRODUCTS } from '../catalog/products';
import { advanceCylinder, dragDegrees, normalizeAngle, ovalPose } from './bestsellerMotion';
import { bestsellerArtwork } from './bestsellerArtwork';

test('automatic rotation moves right to left and crosses the seam without reversing', () => {
  assert.equal(normalizeAngle(-1), 359);
  assert.equal(normalizeAngle(721), 1);
  const result = advanceCylinder(1, -4, 1, true);
  assert.equal(result.angle, 357);
  assert.equal(result.velocity, -4);
});

test('release momentum is frame-rate independent and converges to automatic rotation', () => {
  const simulate = (fps: number) => {
    let state = { angle: 30, velocity: -120 };
    for (let frame = 0; frame < fps * 3; frame++) state = advanceCylinder(state.angle, state.velocity, 1 / fps, true);
    return state;
  };
  const slow = simulate(30), fast = simulate(120);
  assert.ok(Math.abs(slow.angle - fast.angle) < 0.00001);
  assert.ok(Math.abs(slow.velocity + 4) < 0.01);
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

test('the oval extends beyond both page edges and bends inward through the middle', () => {
  for (const width of [320, 390, 1280, 1920]) {
    const middle = ovalPose(0, width), right = ovalPose(90, width), left = ovalPose(270, width);
    assert.equal(middle.x, 0);
    assert.ok(right.x > width / 2 && left.x < -width / 2);
    assert.ok(middle.z < right.z && middle.y > right.y);
    assert.ok(ovalPose(35, width).yaw < 0 && ovalPose(325, width).yaw > 0);
    assert.equal(ovalPose(180, width).front, false);
  }
});

test('the oval completes a seamless closed loop at every viewport width', () => {
  for (const width of [390, 1280]) {
    assert.deepEqual(ovalPose(0, width), ovalPose(360, width));
    assert.deepEqual(ovalPose(-30, width), ovalPose(330, width));
  }
});
