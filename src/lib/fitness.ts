import { addDays } from './dates';
import type { Data, Walk } from './model';

/** Days re-read each time. Health Connect shares 30 days from before it was connected. */
export const HEALTH_DAYS = 30;

const round = (km: number) => Math.round(km * 100) / 100;

/** Replaces the days just read and keeps older ones. */
export function mergeHealth(old: Record<string, number>, fresh: Record<string, number>, from: string) {
  // Apple Health answers "nothing" both for no walking and for access turned off,
  // so an empty answer must not wipe days that were read before.
  if (!Object.keys(fresh).length) return old;
  const kept = Object.entries(old).filter(([date]) => date < from);
  return { ...Object.fromEntries(kept), ...Object.fromEntries(Object.entries(fresh).map(([d, km]) => [d, round(km)])) };
}

export const kmOn = (data: Data, date: string) =>
  round((data.healthKm[date] ?? 0) + data.walks.filter((w) => w.date === date).reduce((sum, w) => sum + w.km, 0));

export const formatKm = (km: number) => String(Math.round(km * 10) / 10);

/** What to say under today's distance. Never "0 km to go" before the goal is met. */
export function goalText(km: number, goal: number) {
  if (km >= goal) return 'Goal reached';
  return `${formatKm(Math.max(0.1, goal - km))} km to go`;
}

export type WalkDay = { date: string; km: number; phoneKm: number; walks: Walk[] };
/** Days with any distance, newest first. */
export function walkDays(data: Data, today: string, days: number): WalkDay[] {
  return Array.from({ length: days }, (_, i) => addDays(today, -i))
    .map((date) => ({ date, km: kmOn(data, date), phoneKm: data.healthKm[date] ?? 0, walks: data.walks.filter((w) => w.date === date) }))
    .filter((d) => d.km > 0);
}

/** Reads "3.5" or "3,5"; undefined when it is not a number between 0 and max. */
export function parseAmount(text: string, max: number, decimals = true) {
  const t = text.trim().replace(',', '.');
  if (!(decimals ? /^\d*\.?\d+$|^\d+\.$/ : /^\d+$/).test(t)) return undefined;
  const n = round(Number(t));
  return n > 0 && n <= max ? n : undefined;
}

export function formatMinutes(n: number) {
  const h = Math.floor(n / 60);
  return [h && `${h} h`, (n % 60 || !h) && `${n % 60} min`].filter(Boolean).join(' ');
}
