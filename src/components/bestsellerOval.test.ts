import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INITIAL_PRODUCTS } from '../catalog/products';
import { finishOf, resolveVariant, sizeChoices, sizeOf } from '../catalog/homeSelection';
import { calculateOrderTotals } from '../utils/commerceRules';
import { dragDistance, glide, ovalGeometry, ovalPose, settleTarget, wrapIndex, wrapOffset } from './bestsellerMotion';
import { bestsellerArtwork } from './bestsellerArtwork';

const featured = INITIAL_PRODUCTS.filter(p => p.isBestSeller).slice(0, 6);

test('a canvas enters from the right, comes closest in the middle and recedes to the left', () => {
  for (const width of [320, 390, 1280, 1920]) {
    const geometry = ovalGeometry(width);
    const poses = [2, 1, 0, -1, -2].map(offset => ovalPose(offset, geometry));
    for (let i = 1; i < poses.length; i++) assert.ok(poses[i].x < poses[i - 1].x, 'moves right to left');
    const [far, near, front] = poses;
    assert.ok(front.scale === 1 && near.scale < 1 && far.scale < near.scale);
    assert.ok(front.y === 0 && near.y < 0 && far.y < near.y, 'climbs away along the oval');
    assert.equal(poses[0].scale.toFixed(6), poses[4].scale.toFixed(6));
    assert.ok(poses.every(pose => Math.abs(pose.yaw) <= 6), 'faces stay front-on');
  }
});

test('the 3D translation lands exactly on the intended screen position', () => {
  const geometry = ovalGeometry(1440, 306);
  for (const offset of [-2.4, -1, 0, 0.5, 2]) {
    const pose = ovalPose(offset, geometry), [x, y, z] = pose.translate;
    const scale = geometry.perspective / (geometry.perspective - z);
    assert.ok(Math.abs(scale - pose.scale) < 1e-9);
    assert.ok(Math.abs(x * scale - pose.x) < 1e-9);
    assert.ok(Math.abs((y + geometry.camera) * scale - geometry.camera - pose.y) < 1e-9);
  }
});

test('six canvases wrap without a visible seam and neighbours keep their order', () => {
  assert.equal(wrapIndex(-1, 6), 5);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => wrapOffset(i, 0, 6)), [0, 1, 2, -3, -2, -1]);
  assert.equal(wrapOffset(0, 5, 6), 1);
  for (const width of [390, 1440]) {
    const pose = ovalPose(3, ovalGeometry(width));
    const halfCanvas = (width < 640 ? width * 0.315 : width * 0.23) * Math.sqrt(1.5) * pose.scale / 2;
    assert.ok(pose.x + halfCanvas * 0.2 > width / 2, 'canvases swap sides at the edge of the screen');
  }
});

test('a drag tracks the pointer, and a release always rests on a canvas', () => {
  assert.ok(dragDistance(-100, 390) > dragDistance(-100, 1440) && dragDistance(-100, 1440) > 0);
  assert.equal(settleTarget(1.3, 0), 1);
  assert.equal(settleTarget(1.3, 2), 2);
  assert.equal(settleTarget(1.3, 100), 3);
  assert.equal(settleTarget(1.3, -100), -1);
});

test('the glide is frame-rate independent and comes to a complete stop', () => {
  const run = (fps: number, seconds: number) => { let p = 0; for (let i = 0; i < fps * seconds; i++) p = glide(p, 1, 1 / fps, 3.1); return p; };
  assert.ok(Math.abs(run(30, 1) - run(120, 1)) < 1e-9);
  assert.equal(run(60, 4), 1);
});

test('every homepage option is a real in-stock variant priced the same in the cart', () => {
  assert.equal(featured.length, 6);
  for (const product of featured) {
    const choices = sizeChoices(product);
    assert.equal(choices.flatMap(c => c.variants).length, Object.values(product.variants).filter(v => v.inStock).length);
    for (const choice of choices) for (const option of choice.variants) {
      const variant = resolveVariant(product, choice.size, finishOf(option));
      assert.equal(variant, product.variants[option.size]);
      const totals = calculateOrderTotals([{ productId: product.id, size: variant.size, quantity: 1 }], INITIAL_PRODUCTS);
      assert.equal(totals.items[0].unitPriceInr, variant.priceInr);
      assert.equal(totals.items[0].variantLabel, variant.label);
    }
  }
});

test('a size or finish the next artwork does not stock falls back to one it does', () => {
  const landscape = featured.find(p => p.canvasFamily === 'landscape')!;
  const fallback = resolveVariant(landscape, '8x12', 'stretched');
  assert.ok(fallback.inStock && sizeOf(fallback) !== '8x12');
  const portrait = featured.find(p => p.canvasFamily === 'portrait')!;
  assert.equal(resolveVariant(portrait, '8x12', 'box-gold').size, '8x12');
  const soldOut = { ...portrait, variants: Object.fromEntries(Object.entries(portrait.variants).map(([k, v]) => [k, { ...v, inStock: false }])) };
  assert.equal(resolveVariant(soldOut, '24x36').inStock, false);
  assert.deepEqual(sizeChoices(soldOut), []);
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
