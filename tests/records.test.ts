import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyData, Task } from '../src/lib/model';
import { buckets, daily, niceTop, stepPeriod, studyStreak, walkStreak } from '../src/lib/records';

const done = (id: string, doneOn: string): Task => ({ id, name: id, group: 'Work', priority: 'Normal', repeat: 'Never', subtasks: [], doneOn });
const data = {
  ...emptyData,
  walkGoal: 5,
  studyGoal: 1,
  healthKm: { '2027-01-05': 4 },
  walks: [
    { id: '1', date: '2027-01-05', km: 1 },
    { id: '2', date: '2027-01-04', km: 6 },
    { id: '3', date: '2027-01-02', km: 9 },
    { id: '4', date: '2027-02-10', km: 3 },
  ],
  studyLogs: [
    { id: 'a', subjectId: 's', date: '2027-01-05', minutes: 30 },
    { id: 'b', subjectId: 's', date: '2026-12-30', minutes: 60 },
    { id: 'c', subjectId: 's', date: '2026-12-21', minutes: 90 },
  ],
  tasks: [done('x', '2027-01-05'), done('y', '2027-01-05')],
};

test('bars add up by day and month', () => {
  const walk = daily(data, 'walk');
  assert.deepEqual(buckets(walk, 'Week', '2027-01-06').map((b) => b.value), [6, 5, 0, 0, 0, 0, 0]);
  assert.equal(buckets(walk, 'Month', '2027-02-01').length, 28);
  assert.deepEqual(buckets(walk, 'Year', '2027-06-01').slice(0, 3).map((b) => b.value), [20, 3, 0]);
  assert.equal(daily(data, 'tasks').get('2027-01-05'), 2);
});

test('axis tops are clean', () => {
  assert.deepEqual([0, 0.3, 3, 5, 10, 11, 95].map((n) => niceTop(n, false)).map((n) => Math.round(n * 100) / 100), [1, 0.4, 4, 6, 10, 20, 100]);
  assert.deepEqual([0, 1, 3].map((n) => niceTop(n, true)), [2, 2, 4]);
});

test('periods stop at today', () => {
  assert.equal(stepPeriod('Month', '2027-01-31', 1, '2027-02-10'), '2027-02-10');
  assert.equal(stepPeriod('Week', '2027-02-10', 1, '2027-02-10'), '2027-02-10');
  assert.equal(stepPeriod('Year', '2027-02-10', -1, '2027-02-10'), '2026-02-10');
});

test('streaks: a missed day or week resets, an unfinished one waits', () => {
  assert.equal(walkStreak(data, '2027-01-05'), 2);
  assert.equal(walkStreak(data, '2027-01-06'), 2); // today not reached yet
  assert.equal(walkStreak(data, '2027-01-07'), 0);
  assert.equal(studyStreak(data, '2027-01-05'), 2); // this week still open
  assert.equal(studyStreak(data, '2027-01-12'), 0);
  assert.equal(walkStreak({ ...data, walkGoal: undefined }, '2027-01-05'), 0);
});
