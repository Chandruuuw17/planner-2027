import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, formatTime, monthGrid, startOfWeek, toDate } from '../src/lib/dates';
import { Entry, Task, emptyData, filterTasks, findOverlaps, itemsOn, layoutDay, nextDue, projectProgress, sortTasks, toggleTask, upcomingReminders } from '../src/lib/model';

const task = (p: Partial<Task>): Task => ({ id: 'a', name: 'A', group: 'Work', priority: 'Normal', repeat: 'Never', subtasks: [], ...p });
const entry = (id: string, start: string, end: string, date = '2027-03-01'): Entry => ({ id, title: id, date, start, end, notes: '' });

test('calendar covers every day of 2027, weeks start on Monday', () => {
  let days = 0;
  for (let m = 1; m <= 12; m++) days += monthGrid(2027, m).flat().filter(Boolean).length;
  assert.equal(days, 365);
  assert.equal(monthGrid(2027, 1)[0].indexOf('2027-01-01'), 4); // a Friday
  assert.equal(startOfWeek('2027-01-01'), '2026-12-28');
  assert.equal(formatTime('00:05'), '12:05 am');
  assert.equal(formatTime('12:30'), '12:30 pm');
});

test('monthly tasks return to the 31st after a short month', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  let tasks = [task({ due: '2027-01-31', repeat: 'Monthly' })];
  tasks = toggleTask(tasks, 'a', '2027-01-31', 'b');
  assert.equal(tasks[1].due, '2027-02-28');
  tasks = toggleTask(tasks, 'b', '2027-02-28', 'c');
  assert.equal(tasks[2].due, '2027-03-31');
});

test('a late repeating task skips to the next future date', () => {
  assert.equal(nextDue(task({ due: '2027-01-01', repeat: 'Weekly' }), '2027-01-20'), '2027-01-22');
  assert.equal(nextDue(task({ due: '2027-01-10', repeat: 'Daily' }), '2027-01-05'), '2027-01-11');
  assert.equal(nextDue(task({}), '2027-01-05'), undefined);
});

test('reopening a repeating task takes back the next occurrence', () => {
  const start = [task({ due: '2027-01-01', repeat: 'Daily', subtasks: [{ id: 's', name: 's', done: true }] })];
  const done = toggleTask(start, 'a', '2027-01-01', 'b');
  assert.equal(done.length, 2);
  assert.equal(done[1].subtasks[0].done, false);
  const reopened = toggleTask(done, 'a', '2027-01-01', 'x');
  assert.equal(reopened.length, 1);
  assert.equal(reopened[0].doneOn, undefined);
});

test('filters and sorting', () => {
  const today = '2027-03-03'; // Wednesday
  const list = [
    task({ id: 'late', due: '2027-02-20' }),
    task({ id: 'lateDone', due: '2027-02-20', doneOn: today }),
    task({ id: 'today', due: today, group: 'Fitness' }),
    task({ id: 'sunday', due: '2027-03-07' }),
    task({ id: 'nextMon', due: '2027-03-08' }),
    task({ id: 'none' }),
  ];
  const ids = (l: Task[]) => l.map((t) => t.id);
  assert.deepEqual(ids(filterTasks(list, 'Overdue', 'All', today)), ['late']);
  assert.deepEqual(ids(filterTasks(list, 'This week', 'All', today)), ['today', 'sunday']);
  assert.deepEqual(ids(filterTasks(list, 'Today', 'Work', today)), []);
  assert.equal(sortTasks(list).at(-1)!.id, 'none');
  const high = [task({ id: 'n', due: today }), task({ id: 'h', due: today, priority: 'High' })];
  assert.deepEqual(ids(sortTasks(high)), ['h', 'n']);
});

test('Business tasks name the company in reminders', () => {
  const data = { ...emptyData, tasks: [task({ group: 'Business', due: '2027-01-02', reminder: 0 })] };
  assert.equal(upcomingReminders(data, toDate('2027-01-01'))[0].body, 'Boostr AI task');
});

test('overlaps ignore back-to-back entries, other days and itself', () => {
  const all = [entry('a', '09:00', '10:00'), entry('b', '10:00', '11:00'), entry('c', '09:30', '09:45', '2027-03-02')];
  assert.deepEqual(findOverlaps(all, entry('new', '09:30', '10:00')).map((e) => e.id), ['a']);
  assert.deepEqual(findOverlaps(all, all[0]), []);
});

test('day layout puts overlapping entries side by side', () => {
  const l = layoutDay([entry('a', '09:00', '11:00'), entry('b', '10:00', '12:00'), entry('c', '11:00', '13:00'), entry('d', '14:00', '15:00')]);
  assert.deepEqual(l.map((x) => [x.entry.id, x.col, x.cols]), [['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);
});

test('project progress and project dates on the calendar', () => {
  const tasks = [task({ id: '1', projectId: 'p', doneOn: '2027-01-02' }), task({ id: '2', projectId: 'p' })];
  assert.deepEqual(projectProgress(tasks, 'p'), { done: 1, total: 2, ratio: 0.5 });
  assert.equal(projectProgress([], 'p').ratio, 0);
  const data = { ...emptyData, projects: [{ id: 'p', name: 'P', status: 'Active' as const, notes: '', due: '2027-05-01' }] };
  assert.equal(itemsOn(data, '2027-05-01').projects[0].kind, 'due');
});

test('reminders: future only, open tasks only, soonest 60', () => {
  const now = toDate('2027-01-01', '08:55');
  const data = {
    ...emptyData,
    tasks: [
      task({ id: 'x', due: '2027-01-01', reminder: 0 }),
      task({ id: 'past', due: '2027-01-01', reminder: 10 }),
      task({ id: 'done', due: '2027-01-02', reminder: 0, doneOn: '2027-01-01' }),
    ],
    entries: Array.from({ length: 70 }, (_, i) => ({ ...entry(`e${i}`, '10:00', '11:00', '2027-02-01'), reminder: 1440 })),
  };
  const r = upcomingReminders(data, now);
  assert.equal(r.length, 60);
  assert.equal(r[0].id, 'task-x');
  assert.equal(r[1].at.getTime(), toDate('2027-01-31', '10:00').getTime());
});
