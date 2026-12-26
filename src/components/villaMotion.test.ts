import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { FILM, paintingAt, ROOM } from './villaMotion.ts';
import { VILLA_PATH } from './villaPath.ts';

test('the painting has a place in every picture of the film, and only jumps where the film does', () => {
  const cuts = VILLA_PATH.slice(1).map(shot => shot[0][0]), last = VILLA_PATH.at(-1)!.at(-1)![0];
  assert.deepEqual([cuts, last], [[214, 296, 368, 435, 512, 622], 765]);
  let before = paintingAt(0);
  for (let picture = 0; picture <= last; picture++) {
    const now = paintingAt(picture / 24);
    assert.ok(now.every(Number.isFinite) && now[2] > 0 && now[3] > 0, 'picture ' + picture);
    if (!cuts.includes(picture)) assert.ok(now.every((value, i) => Math.abs(value - before[i]) < 30), 'moves on evenly at picture ' + picture + ': ' + before + ' to ' + now);
    before = now;
  }
  for (const shot of VILLA_PATH) for (const [picture, ...place] of shot) assert.deepEqual(paintingAt(picture / 24).map(Math.round), place);
});

test('before the start and after the end it stays where it is', () => {
  assert.deepEqual(paintingAt(-3), paintingAt(0));
  assert.deepEqual(paintingAt(99), paintingAt(765 / 24));
});

test('every file of the film is there, small enough for Cloudflare, and has the number the tool writes', () => {
  for (const shape of ['large', 'small']) {
    for (const ending of ['.mp4', '-av1.mp4', '-first.avif', '-first.webp', '-room.avif', '-room.webp']) assert.ok(existsSync('public' + FILM + shape + ending), shape + ending);
    for (const ending of ['.mp4', '-av1.mp4']) assert.ok(statSync('public' + FILM + shape + ending).size < 25 * 1024 * 1024, 'Cloudflare takes files up to 25 MB');
  }
  const tool = readFileSync('tools/build_film.sh', 'utf8');
  assert.equal(FILM, `/assets/film/villa-${/^V=(\d+);/m.exec(tool)![1]}-`);
  assert.equal(ROOM * 24, Number(/still large room (\d+)/.exec(tool)![1]));
});
