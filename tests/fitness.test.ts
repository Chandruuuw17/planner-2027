import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatKm, formatMinutes, goalText, kmOn, mergeHealth, parseAmount, walkDays } from '../src/lib/fitness';
import { emptyData } from '../src/lib/model';

const data = {
  ...emptyData,
  healthKm: { '2027-01-05': 2.1, '2027-01-03': 4 },
  walks: [
    { id: 'a', date: '2027-01-05', km: 1.2 },
    { id: 'b', date: '2027-01-04', km: 0.1 },
    { id: 'c', date: '2027-01-04', km: 0.2 },
  ],
};

test('a day adds phone distance and typed walks', () => {
  assert.equal(kmOn(data, '2027-01-05'), 3.3);
  assert.equal(kmOn(data, '2027-01-04'), 0.3);
  assert.equal(kmOn(data, '2027-01-01'), 0);
  assert.deepEqual(walkDays(data, '2027-01-05', 2).map((d) => d.date), ['2027-01-05', '2027-01-04']);
});

test('a new health read replaces its own days and keeps older ones', () => {
  const old = { '2026-12-01': 5, '2027-01-04': 9, '2027-01-05': 1 };
  assert.deepEqual(mergeHealth(old, { '2027-01-05': 2.34567 }, '2027-01-01'), { '2026-12-01': 5, '2027-01-05': 2.35 });
  assert.equal(mergeHealth(old, {}, '2027-01-01'), old);
});

test('amounts accept a comma and refuse nonsense', () => {
  assert.equal(parseAmount('3,5', 200), 3.5);
  assert.equal(parseAmount(' .5 ', 200), 0.5);
  assert.equal(parseAmount('3.', 200), 3);
  for (const bad of ['', '0', '-2', 'abc', '1.2.3', '201', '0.001']) assert.equal(parseAmount(bad, 200), undefined, bad);
  assert.equal(parseAmount('45', 1440, false), 45);
  assert.equal(parseAmount('4.5', 1440, false), undefined);
});

test('wording', () => {
  assert.equal(goalText(4.98, 5), '0.1 km to go');
  assert.equal(goalText(5, 5), 'Goal reached');
  assert.equal(formatKm(3.25), '3.3');
  assert.deepEqual([45, 60, 90].map(formatMinutes), ['45 min', '1 h', '1 h 30 min']);
});
