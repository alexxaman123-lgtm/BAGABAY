import test from 'node:test';
import assert from 'node:assert/strict';
import { estimatedDelivery } from './delivery';

const on = (iso: string) => estimatedDelivery(new Date(iso));

test('the estimate is ten calendar days after today', () => {
  assert.equal(on('2026-12-17T06:00:00Z').label, '27 December');
  assert.equal(on('2026-12-17T06:00:00Z').iso, '2026-12-27');
});
test('it rolls over months, years and leap days', () => {
  assert.equal(on('2026-12-25T06:00:00Z').iso, '2027-01-04');
  assert.equal(on('2026-12-25T06:00:00Z').label, '4 January');
  assert.equal(on('2027-04-25T06:00:00Z').label, '5 May');
  assert.equal(on('2028-02-20T06:00:00Z').label, '1 March');
  assert.equal(on('2027-02-20T06:00:00Z').label, '2 March');
});
test('the day is counted in India, not where the visitor or server is', () => {
  // 19:00 UTC on the 17th is already 00:30 on the 18th in Kolkata.
  assert.equal(on('2026-12-17T18:29:59Z').label, '27 December');
  assert.equal(on('2026-12-17T18:30:00Z').label, '28 December');
  assert.equal(on('2026-12-31T19:00:00Z').iso, '2027-01-11');
});
