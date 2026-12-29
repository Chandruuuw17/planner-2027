import { addDays, startOfWeek } from './dates';
import type { Data, StudyTimer } from './model';

export const LOG_DAYS = 30;

export const elapsedMs = (t: StudyTimer, now: number) => t.savedMs + (t.runningSince ? Math.max(0, now - t.runningSince) : 0);
export const pauseTimer = (t: StudyTimer, now: number): StudyTimer => ({ ...t, savedMs: elapsedMs(t, now), runningSince: undefined });
export const resumeTimer = (t: StudyTimer, now: number): StudyTimer => (t.runningSince ? t : { ...t, runningSince: now });
/** Whole minutes to save: at least 1, at most a day. */
export const timerMinutes = (t: StudyTimer, now: number) => Math.min(1440, Math.max(1, Math.round(elapsedMs(t, now) / 60_000)));

export function formatClock(ms: number) {
  const sec = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(sec / 3600)}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
}

const sum = (logs: Data['studyLogs']) => logs.reduce((n, l) => n + l.minutes, 0);
export const minutesOn = (data: Data, date: string) => sum(data.studyLogs.filter((l) => l.date === date));
export const subjectMinutes = (data: Data, subjectId: string) => sum(data.studyLogs.filter((l) => l.subjectId === subjectId));

/** Minutes studied from Monday to Sunday of the week holding `today`. */
export function weekMinutes(data: Data, today: string) {
  const from = startOfWeek(today);
  const to = addDays(from, 6);
  return sum(data.studyLogs.filter((l) => l.date >= from && l.date <= to));
}

/** Adds https:// when missing; undefined when it is not a web address. */
export function cleanUrl(text: string) {
  const t = text.trim();
  if (!t || /\s/.test(t)) return undefined;
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
  return /^https?:\/\/[^/?#]+\.[^/?#.]+/i.test(url) ? url : undefined;
}
export const linkLabel = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
