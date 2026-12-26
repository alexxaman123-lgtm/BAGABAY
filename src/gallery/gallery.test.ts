import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS } from '../catalog/products';
import { startingVariant } from '../catalog/canvasOptions';
import { sizeChoices } from '../catalog/homeSelection';
import { flightPose, printedSize, TIMING, type Pose } from './flight';
import { finishOf, frameMargin, PROFILE, type Finish } from './finish';
import { frameParts } from './frames';
import { boxFor } from './packingPlan';
import { between, detailView, hangIn, slidesFor, turnView, type Room } from './rooms';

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
      assert.ok(Math.abs(poses[i].yaw) < 80 && Math.abs(poses[i].pitch) < 25);
      assert.ok(Math.abs(poses[i].yaw - poses[i - 1].yaw) < 4 && Math.hypot(poses[i].x - poses[i - 1].x, poses[i].y - poses[i - 1].y) < 24, 'frame ' + i);
      assert.ok(poses[i].lift >= 0);
    }
  }
});

test('the whole sequence is over inside 3.2 seconds', () => {
  assert.ok(TIMING.details + .35 + TIMING.reveal <= 3.2 && TIMING.flight <= 2.6);
});

test('sizes keep the proportions of the artwork', () => {
  for (const ratio of [.715, 1, 1.507]) {
    const size = printedSize(ratio, 91.4, 91.4);
    assert.ok(Math.abs(size.width / size.height - ratio) < 1e-9 && Math.abs(Math.max(size.width, size.height) - 91.4) < 1e-9);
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

const STAGES = [{ width: 390, height: 520 }, { width: 375, height: 480 }, { width: 768, height: 640 }, { width: 900, height: 808 }, { width: 1250, height: 980 }].map(s => ({ left: 0, top: 0, ...s }));
const ROOMS = ['God Artworks', 'Astrological Artworks'].flatMap(c => slidesFor(c)).filter((s): s is Room => s.kind === 'room');

test('each gallery is seven slides: the wall of the shop first, then rooms around one turning canvas and one close-up', () => {
  for (const category of ['God Artworks', 'Religious Artworks', 'Astrological Artworks', 'Nature Artworks', 'Modern Artworks', 'Love Artworks']) {
    const slides = slidesFor(category);
    assert.equal(slides.length, 7);
    assert.equal(new Set(slides.map(s => s.id)).size, 7);
    assert.equal(slides[0].id, 'home');
    assert.deepEqual(slides.map(s => s.kind), ['room', 'room', 'room', 'turn', 'room', 'detail', 'room']);
  }
});

test('a larger canvas is larger in the room by exactly its real size, and the photograph always fills the view', () => {
  for (const stage of STAGES) for (const room of ROOMS) {
    const small = hangIn(room, stage, 50.8, 91.4), large = hangIn(room, stage, 91.4, 91.4);
    assert.equal(small.pose.scale, large.pose.scale);
    assert.deepEqual(small.image, large.image);
    const { left, top, width, height } = large.image;
    assert.ok(left <= 1e-6 && top <= 1e-6 && left + width >= stage.width - 1e-6 && top + height >= stage.height - 1e-6, room.id + ' fills ' + stage.width);
    assert.ok(Math.abs(width / height - room.ratio) < 1e-9, room.id + ' keeps its proportions');
    const half = 91.4 / 2 * large.pose.scale;
    assert.ok(large.pose.y - half >= 0 && large.pose.y + half <= stage.height, room.id + ' canvas fits at ' + stage.width);
    assert.ok(large.pose.y + half <= top + room.base * height + 1e-6, room.id + ' canvas hangs above the furniture');
  }
});

test('between two walls the canvas leaves and arrives with the wall it hangs on, without jumps', () => {
  const stage = STAGES[3], from = hangIn(ROOMS[0], stage, 91.4, 91.4).pose, to = hangIn(ROOMS[1], stage, 91.4, 91.4).pose, e = 1e-4;
  for (const key of Object.keys(from) as (keyof Pose)[]) {
    assert.ok(Math.abs(between(from, to, 0, stage.width, 1)[key] - from[key]) < 1e-9);
    assert.ok(Math.abs(between(from, to, 1, stage.width, 1)[key] - to[key]) < 1e-6, key);
  }
  assert.ok(Math.abs((between(from, to, e, stage.width, 1).x - from.x) / (e * stage.width) + 1) < .01, 'leaves at the speed of the wall');
  const poses = Array.from({ length: 101 }, (_, i) => between(from, to, i / 100, stage.width, 1));
  assert.ok(Math.max(...poses.map(p => Math.abs(p.yaw))) > 20 && Math.max(...poses.map(p => Math.abs(p.yaw))) < 80);
  for (let i = 1; i < poses.length; i++) assert.ok(Math.abs(poses[i].x - poses[i - 1].x) < stage.width * .03);
  assert.ok(Array.from({ length: 101 }, (_, i) => between(from, to, i / 100, stage.width, 1, true)).every(p => Math.abs(p.yaw) < 1e-9 && p.lift === 0), 'stays flat with reduced motion');
});

test('the turning canvas and the close-up are not enlarged far beyond the pixels the artwork has', () => {
  for (const stage of STAGES) for (const density of [1, 2, 3]) {
    const turn = turnView(stage, 61, 91.4, 860, density), near = detailView(stage, 61, 91.4, 860, density);
    assert.ok(91.4 * turn.scale * density <= 860 * 1.3 + 1e-6);
    assert.ok(near.scale > turn.scale && 91.4 * near.scale * density <= 860 * 1.3 * 1.85 + 1e-6);
  }
});

test('a canvas turned by hand clears the controls at every angle', () => {
  for (const [width, height] of [[390, 523], [320, 397], [768, 635], [994, 840], [1325, 1020]]) for (const [w, h] of [[61, 91], [91, 61], [61, 61]]) {
    const pose = turnView({ left: 0, top: 0, width, height }, w, h, 1600, 2), away = Math.max(width, height) * 1.5;
    for (let yaw = 0; yaw < 360; yaw += 5) {
      const turn = Math.abs(Math.sin(yaw * Math.PI / 180)), near = away / (away - pose.lift - turn * w * pose.scale); // it comes off the wall as it turns
      const top = height / 2 + (pose.y - height / 2 - h * pose.scale / 2) * near, bottom = height / 2 + (pose.y - height / 2 + h * pose.scale / 2) * near;
      assert.ok(top >= (height < 600 ? 118 : 144) && bottom <= height, `${width}x${height} ${w}x${h} at ${yaw}: ${top} to ${bottom}`);
    }
  }
});

const FRAMED = (['box', 'floater'] as const).flatMap(frame => (['black', 'gold', 'white'] as const).map(colour => finishOf(frame, colour) as Exclude<Finish, 'stretched'>));
test('a frame is built to its profile: mitred, facing outwards, a floater with free air round the canvas and a box frame just over its edge', () => {
  assert.equal(new Set(FRAMED).size, 6);
  assert.equal(frameMargin('stretched'), 0);
  for (const finish of FRAMED) for (const [width, height] of [[61, 91.4], [91.4, 61], [45.7, 45.7]]) {
    const depth = 1.905, p = PROFILE[finish.startsWith('box') ? 'box' : 'floater'], solid = frameParts(width, height, depth, finish).filter(part => part.made !== 'shade');
    let front = -Infinity, out = 0;
    for (const { geometry } of solid) {
      const at = geometry.getAttribute('position'), facing = geometry.getAttribute('normal'), order = geometry.index!;
      for (let i = 0; i < at.count; i++) {
        const u = Math.abs(at.getX(i)) - width / 2, v = Math.abs(at.getY(i)) - height / 2, z = at.getZ(i);
        assert.ok(Math.abs(u - v) < 1e-4, finish + ' corners meet on the diagonal');
        assert.ok(Math.abs(Math.hypot(facing.getX(i), facing.getY(i), facing.getZ(i)) - 1) < 1e-5, finish + ' normals');
        if (z > -depth) assert.ok(u >= (finish.startsWith('floater') ? .85 : -.25), finish + ' at ' + u + ' cm from the edge, ' + z + ' cm deep');
        front = Math.max(front, z); out = Math.max(out, u);
      }
      for (let i = 0; i < order.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => { const n = order.getX(i + k); return { p: [at.getX(n), at.getY(n), at.getZ(n)], n: [facing.getX(n), facing.getY(n), facing.getZ(n)] }; });
        const e = b.p.map((v, k) => v - a.p[k]), f = c.p.map((v, k) => v - a.p[k]), way = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        assert.ok(way.reduce((sum, v, k) => sum + v * (a.n[k] + b.n[k] + c.n[k]), 0) > 0, finish + ' faces outwards');
      }
    }
    assert.ok(Math.abs(out - frameMargin(finish)) < 1e-4 && Math.abs(front - p.rise) < .02, finish + ' reaches ' + out + ' cm out and ' + front + ' cm forward');
  }
  assert.ok(PROFILE.floater.gap >= .6 && PROFILE.floater.gap <= 1.3, 'the gap of a real floater, 6 to 13 mm');
});

test('every canvas, framed or not, fits into its box with the lid shut, and the box fits the screen', () => {
  for (const finish of ['stretched', ...FRAMED] as Finish[]) for (const [w, h] of [[20.3, 30.5], [45.7, 45.7], [61, 91.4], [91.4, 61], [91.4, 91.4]]) for (const [screenWidth, screenHeight] of [[320, 640], [390, 844], [844, 390], [768, 1024], [1440, 900], [1920, 1080]]) {
    const margin = frameMargin(finish), rise = finish === 'stretched' ? 0 : PROFILE[finish.startsWith('box') ? 'box' : 'floater'].rise, behind = finish === 'stretched' ? 0 : .5;
    const box = boxFor(w + margin * 2, h + margin * 2, screenWidth, screenHeight), name = finish + ' ' + w + ' x ' + h;
    assert.ok(box.width - 2 * box.board > w + margin * 2 + 2 && box.height - 2 * box.board > h + margin * 2 + 2, name + ' has air round it');
    assert.ok(box.out.bed - 1.905 / 2 - behind > -box.depth / 2 + box.board, name + ' lies on the bed, not in it');
    assert.ok(box.out.bed + 1.905 / 2 + rise < box.depth / 2 - .5, name + ' lies below the lid');
    assert.ok(box.out.clear - 1.905 / 2 - behind > box.depth / 2 + 5, name + ' starts clear of the box');
    assert.ok(box.width * box.scale <= screenWidth * .57 && box.height * box.scale <= screenHeight * .57 && box.height * box.scale > 60, name + ' on ' + screenWidth);
  }
});
