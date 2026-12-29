import { addDays, addMonths, daysInMonth, formatDate, makeKey, MONTHS, parseKey, startOfWeek, WEEKDAYS, weekDays } from './dates';
import { formatKm, formatMinutes, kmOn } from './fitness';
import { weekMinutes } from './learning';
import type { Data } from './model';

export const PERIODS = ['Day', 'Week', 'Month', 'Year'] as const;
export type Period = (typeof PERIODS)[number];
export type Measure = 'walk' | 'study' | 'tasks';

/** Km, minutes or tasks done for each date that has any. */
export function daily(data: Data, measure: Measure) {
  const map = new Map<string, number>();
  const add = (date: string, n: number) => map.set(date, (map.get(date) ?? 0) + n);
  if (measure === 'walk') {
    Object.entries(data.healthKm).forEach(([date, km]) => add(date, km));
    data.walks.forEach((w) => add(w.date, w.km));
  } else if (measure === 'study') data.studyLogs.forEach((l) => add(l.date, l.minutes));
  else data.tasks.forEach((t) => t.doneOn && add(t.doneOn, 1));
  return map;
}

/** One bar: a day, or a month in the year view. */
export type Bucket = { key: string; name: string; tick: string; value: number };

export function buckets(values: Map<string, number>, period: Exclude<Period, 'Day'>, date: string): Bucket[] {
  const day = (key: string, tick: string) => ({ key, name: formatDate(key), tick, value: values.get(key) ?? 0 });
  const { y, m } = parseKey(date);
  if (period === 'Week') return weekDays(date).map((d, i) => day(d, WEEKDAYS[i]));
  if (period === 'Month') return Array.from({ length: daysInMonth(y, m) }, (_, i) => day(makeKey(y, m, i + 1), i % 7 === 0 ? String(i + 1) : ''));
  return MONTHS.map((name, i) => {
    const prefix = makeKey(y, i + 1, 1).slice(0, 8);
    let value = 0;
    for (const [d, n] of values) if (d.startsWith(prefix)) value += n;
    return { key: prefix + '01', name, tick: name[0], value };
  });
}

export const formatValue = (measure: Measure, n: number) =>
  measure === 'walk' ? `${formatKm(n)} km` : measure === 'study' ? formatMinutes(n) : n === 1 ? '1 task' : `${n} tasks`;

/** A clean axis top whose half is clean too. */
export function niceTop(max: number, whole: boolean) {
  if (max <= 0) return whole ? 2 : 1;
  const unit = 10 ** Math.floor(Math.log10(max));
  const top = [1, 2, 4, 6, 8, 10].map((n) => n * unit).find((n) => n >= max - 1e-9)!;
  return whole ? Math.max(2, top) : top;
}

export function periodLabel(period: Period, date: string) {
  const { y, m } = parseKey(date);
  if (period === 'Day') return formatDate(date, true);
  if (period === 'Week') return `${formatDate(startOfWeek(date)).slice(4)} to ${formatDate(addDays(startOfWeek(date), 6)).slice(4)}`;
  return period === 'Month' ? `${MONTHS[m - 1]} ${y}` : String(y);
}

/** Moves one period back or forward, never past the period holding today. */
export function stepPeriod(period: Period, date: string, n: 1 | -1, today: string) {
  const next = period === 'Day' ? addDays(date, n) : period === 'Week' ? addDays(date, 7 * n) : addMonths(date, period === 'Month' ? n : 12 * n);
  return next > today ? today : next;
}

/** Days in a row at the walking goal. Today only counts once it is reached. */
export function walkStreak(data: Data, today: string) {
  const goal = data.walkGoal;
  if (!goal) return 0;
  let date = kmOn(data, today) >= goal ? today : addDays(today, -1);
  let n = 0;
  for (; kmOn(data, date) >= goal; date = addDays(date, -1)) n++;
  return n;
}

/** Weeks in a row at the study target. This week only counts once it is reached. */
export function studyStreak(data: Data, today: string) {
  const goal = (data.studyGoal ?? 0) * 60;
  if (!goal) return 0;
  let date = weekMinutes(data, today) >= goal ? today : addDays(today, -7);
  let n = 0;
  for (; weekMinutes(data, date) >= goal; date = addDays(date, -7)) n++;
  return n;
}
