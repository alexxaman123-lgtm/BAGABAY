import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS } from '../catalog/products';
import { startingVariant } from '../catalog/canvasOptions';
import { sizeChoices } from '../catalog/homeSelection';
import { closeView, flightPose, LIMITS, printedSize, ROOM, roomView, TIMING, type Pose } from './flight';

const viewport = { width: 1440, height: 900 };
const start: Pose = { x: 1100, y: 620, scale: 2, lift: 0, yaw: 20, pitch: 0, roll: 0, shadow: 0 };
const end: Pose = { x: 460, y: 480, scale: 7, lift: 0, yaw: 0, pitch: 0, roll: 0, shadow: 1 };

test('the move starts exactly on the clicked canvas and ends square on the wall', () => {
  const first = flightPose(0, start, end, viewport), last = flightPose(1, start, end, viewport);
  for (const key of Object.keys(start) as (keyof Pose)[]) {
    assert.ok(Math.abs(first[key] - start[key]) < 1e-9, 'start ' + key);
    assert.ok(Math.abs(last[key] - end[key]) < 1e-9, 'end ' + key);
  }
});

test('the canvas turns enough to show its edge, never its back, and moves without jumps', () => {
  for (const from of [start, { ...start, x: 100, yaw: -40 }, { ...start, x: 460, y: 100, yaw: 0 }]) {
    const poses = Array.from({ length: 145 }, (_, i) => flightPose(i / 144, from, end, viewport));
    assert.ok(Math.max(...poses.map(p => Math.abs(p.yaw))) > 30, 'shows its side');
    for (let i = 1; i < poses.length; i++) {
      assert.ok(Math.abs(poses[i].yaw) <= LIMITS.yaw && Math.abs(poses[i].pitch) <= LIMITS.pitch);
      assert.ok(Math.abs(poses[i].yaw - poses[i - 1].yaw) < 4 && Math.hypot(poses[i].x - poses[i - 1].x, poses[i].y - poses[i - 1].y) < 24, 'frame ' + i);
      assert.ok(poses[i].lift >= 0);
    }
  }
});

test('the whole sequence is over inside 3.2 seconds', () => {
  assert.ok(TIMING.details + .35 + TIMING.reveal <= 3.2 && TIMING.flight <= 2.6);
});

test('sizes keep the proportions of the artwork and one scale in the room', () => {
  for (const ratio of [.715, 1, 1.507]) {
    const size = printedSize(ratio, 91.4, 91.4);
    assert.ok(Math.abs(size.width / size.height - ratio) < 1e-9 && Math.abs(Math.max(size.width, size.height) - 91.4) < 1e-9);
  }
  for (const region of [{ left: 0, top: 92, width: 950, height: 808 }, { left: 0, top: 96, width: 390, height: 478 }, { left: 0, top: 92, width: 1700, height: 900 }]) {
    const small = roomView(region, 30.5), large = roomView(region, 91.4);
    assert.equal(small.scale, large.scale);
    assert.ok(ROOM.width * small.scale >= region.width - 1e-6, 'the photograph fills the view');
    assert.ok(large.y - 45.7 * large.scale > region.top - 100, 'the largest canvas fits');
    const near = closeView(region, 61, 91.4);
    assert.ok(91.4 * near.scale < region.height && 61 * near.scale < region.width);
  }
});

test('every product opens on a price that can be bought, and only real in-stock sizes are offered', () => {
  for (const product of INITIAL_PRODUCTS) {
    assert.ok(startingVariant(product).inStock, product.slug);
    const choices = sizeChoices(product);
    assert.ok(choices.length > 0);
    assert.equal(choices.flatMap(c => c.variants).length, Object.values(product.variants).filter(v => v.inStock).length);
  }
});
