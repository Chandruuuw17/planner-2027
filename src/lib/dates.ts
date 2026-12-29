// Dates are 'YYYY-MM-DD' and times 'HH:MM' strings in the phone's local time,
// so they sort as text and never shift with the time zone.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => toKey(new Date());

export function parseKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
}

/** A real Date at the given local time. */
export function toDate(key: string, time = '00:00') {
  const { y, m, d } = parseKey(key);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

export const makeKey = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();

export function addDays(key: string, n: number) {
  const { y, m, d } = parseKey(key);
  return toKey(new Date(y, m - 1, d + n));
}

/** Adds months, landing on `day` or on the month's last day when it is shorter. */
export function addMonths(key: string, n: number, day = parseKey(key).d) {
  const { y, m } = parseKey(key);
  const first = new Date(y, m - 1 + n, 1);
  const yy = first.getFullYear();
  const mm = first.getMonth() + 1;
  return makeKey(yy, mm, Math.min(day, daysInMonth(yy, mm)));
}

/** Monday = 0 … Sunday = 6. */
export const weekdayIndex = (key: string) => (toDate(key).getDay() + 6) % 7;
export const startOfWeek = (key: string) => addDays(key, -weekdayIndex(key));
export const weekDays = (key: string) => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(key), i));

/** Weeks of a month; null marks cells outside it. */
export function monthGrid(y: number, m: number): (string | null)[][] {
  const lead = weekdayIndex(makeKey(y, m, 1));
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(makeKey(y, m, d));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
export const fromMinutes = (n: number) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;

export function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
}

export function formatDate(key: string, long = false) {
  const { y, m, d } = parseKey(key);
  const wd = WEEKDAYS[weekdayIndex(key)];
  return long ? `${wd}, ${d} ${MONTHS[m - 1]} ${y}` : `${wd} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

export function relativeDate(key: string, today: string) {
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  if (key === addDays(today, -1)) return 'Yesterday';
  return key.slice(0, 4) === today.slice(0, 4) ? formatDate(key) : `${formatDate(key)} ${key.slice(0, 4)}`;
}
