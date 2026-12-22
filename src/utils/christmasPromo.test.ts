import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChristmasKitTextExport,
  formatChristmasCountdownLabel,
  getChristmasCountdown,
  getChristmasDisciplineKit,
  isChristmasPromoActive,
  toggleChristmasDay,
} from './christmasPromo.ts';

test('isChristmasPromoActive stays active during Christmas week 2026 and auto-expires Jan 1 2027', () => {
  assert.equal(isChristmasPromoActive(Date.parse('2026-12-20T23:59:59Z')), false);
  assert.equal(isChristmasPromoActive(Date.parse('2026-12-22T12:00:00Z')), true);
  assert.equal(isChristmasPromoActive(Date.parse('2026-12-25T10:00:00Z')), true);
  assert.equal(isChristmasPromoActive(Date.parse('2026-12-31T23:59:59Z')), true);
  assert.equal(isChristmasPromoActive(Date.parse('2027-01-01T00:00:00Z')), false);
});

test('getChristmasCountdown returns remaining days/hours/minutes and ended flag', () => {
  const c = getChristmasCountdown(Date.parse('2026-12-29T21:30:00Z'));
  assert.equal(c.ended, false);
  assert.equal(c.days, 2);
  assert.equal(c.hours, 2);
  assert.equal(c.minutes, 29);

  const labelIt = formatChristmasCountdownLabel(c, 'it');
  assert.ok(labelIt.includes('31 dic'));
  assert.ok(labelIt.includes('2g 2h 29m'));

  const ended = getChristmasCountdown(Date.parse('2027-01-02T00:00:00Z'));
  assert.equal(ended.ended, true);
  assert.equal(formatChristmasCountdownLabel(ended, 'en'), 'Promo ended');
});

test('toggleChristmasDay toggles valid 1..7 days cleanly and ignores invalid numbers', () => {
  assert.deepEqual(toggleChristmasDay([], 1), [1]);
  assert.deepEqual(toggleChristmasDay([1, 3], 2), [1, 2, 3]);
  assert.deepEqual(toggleChristmasDay([1, 2, 3], 2), [1, 3]);
  assert.deepEqual(toggleChristmasDay([1], 0), [1]);
  assert.deepEqual(toggleChristmasDay([1], 8), [1]);
});

test('discipline kit has 7 honest educational tasks and export carries Saint Vincent disclosure', () => {
  const kitIt = getChristmasDisciplineKit('it');
  const kitEn = getChristmasDisciplineKit('en');
  const kitEs = getChristmasDisciplineKit('es');
  assert.equal(kitIt.length, 7);
  assert.equal(kitEn.length, 7);
  assert.equal(kitEs.length, 7);

  const txtIt = buildChristmasKitTextExport('it');
  assert.ok(txtIt.includes('271 LLC 2020'));
  assert.ok(!txtIt.includes('2023-00231'));
  assert.ok(!txtIt.toLowerCase().includes('saint lucia'));
  assert.ok(txtIt.includes('Giorno 7'));
});
