import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanUrl, elapsedMs, formatClock, linkLabel, pauseTimer, resumeTimer, subjectMinutes, timerMinutes, weekMinutes } from '../src/lib/learning';
import { emptyData, itemsOn, repeatsOn, Task } from '../src/lib/model';

test('timer counts across pauses and app restarts', () => {
  const start = { subjectId: 's', savedMs: 0, runningSince: 1000 };
  const paused = pauseTimer(start, 61_000);
  assert.equal(elapsedMs(paused, 999_999), 60_000);
  assert.deepEqual(pauseTimer(paused, 999_999), paused);
  const again = resumeTimer(JSON.parse(JSON.stringify(paused)), 100_000);
  assert.equal(elapsedMs(again, 130_000), 90_000);
  assert.equal(timerMinutes(again, 130_000), 2);
  assert.equal(timerMinutes(start, 1000), 1);
  assert.equal(elapsedMs(start, 0), 0); // phone clock moved back
  assert.equal(timerMinutes(start, 1e12), 1440);
  assert.equal(formatClock(3_725_000), '1:02:05');
});

test('week runs Monday to Sunday', () => {
  const log = (date: string, minutes: number, subjectId = 's') => ({ id: date, subjectId, date, minutes });
  const data = { ...emptyData, studyLogs: [log('2027-01-03', 5), log('2027-01-04', 10), log('2027-01-10', 20, 'gone'), log('2027-01-11', 40)] };
  assert.equal(weekMinutes(data, '2027-01-06'), 30);
  assert.equal(subjectMinutes(data, 's'), 55);
});

test('web links', () => {
  assert.equal(cleanUrl(' example.com/a '), 'https://example.com/a');
  assert.equal(cleanUrl('http://x.org'), 'http://x.org');
  for (const bad of ['', 'hello', 'two words.com', 'javascript:alert(1)', 'file://a.b/c', 'https://']) assert.equal(cleanUrl(bad), undefined, bad);
  assert.equal(linkLabel('https://www.example.com/'), 'example.com');
});

test('repeating sessions show on later dates', () => {
  const t = (p: Partial<Task>): Task => ({ id: 'a', name: 'A', group: 'Learning', priority: 'Normal', repeat: 'Weekly', subtasks: [], due: '2027-01-05', ...p });
  assert.equal(repeatsOn(t({}), '2027-01-05'), false); // the task itself
  assert.equal(repeatsOn(t({}), '2027-01-12'), true);
  assert.equal(repeatsOn(t({}), '2027-01-13'), false);
  assert.equal(repeatsOn(t({}), '2026-12-29'), false);
  assert.equal(repeatsOn(t({ doneOn: '2027-01-05' }), '2027-01-12'), false);
  assert.equal(repeatsOn(t({ repeat: 'Daily' }), '2027-06-01'), true);
  assert.equal(repeatsOn(t({ repeat: 'Monthly', due: '2027-01-31' }), '2027-02-28'), true);
  assert.equal(repeatsOn(t({ repeat: 'Monthly', due: '2027-02-28', repeatDay: 31 }), '2027-03-28'), false);
  assert.equal(itemsOn({ ...emptyData, tasks: [t({})] }, '2027-01-12').repeats.length, 1);
});
