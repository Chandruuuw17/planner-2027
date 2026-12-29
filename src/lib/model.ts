import { addDays, addMonths, daysInMonth, parseKey, startOfWeek, toDate, toMinutes, weekdayIndex } from './dates';

export const GROUPS = ['Work', 'Business', 'Projects', 'Fitness', 'Learning', 'Personal'] as const;
export type Group = (typeof GROUPS)[number];
/** The company that Business tasks are for. */
export const COMPANY = 'Boostr AI';
export const groupLabel = (g: Group) => (g === 'Business' ? `Business, ${COMPANY}` : g);
export const PRIORITIES = ['Low', 'Normal', 'High'] as const;
export type Priority = (typeof PRIORITIES)[number];
export const REPEATS = ['Never', 'Daily', 'Weekly', 'Monthly'] as const;
export type Repeat = (typeof REPEATS)[number];
export const STATUSES = ['Planned', 'Active', 'On hold', 'Finished'] as const;
export type Status = (typeof STATUSES)[number];

export type Subtask = { id: string; name: string; done: boolean };

export type Task = {
  id: string;
  name: string;
  group: Group;
  priority: Priority;
  repeat: Repeat;
  subtasks: Subtask[];
  due?: string;
  time?: string;
  projectId?: string;
  /** Set on study sessions, which are Learning tasks. */
  subjectId?: string;
  /** Planned length of a study session. */
  minutes?: number;
  /** Minutes before the due time; undefined = no reminder. */
  reminder?: number;
  /** Day of the month a monthly task belongs on, kept through short months. */
  repeatDay?: number;
  /** The date it was ticked off; undefined = still open. */
  doneOn?: string;
  fileIds?: string[];
  /** The next occurrence created when this one was ticked off. */
  nextId?: string;
};

export type Entry = {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  notes: string;
  projectId?: string;
  reminder?: number;
};

export type Project = {
  id: string;
  name: string;
  status: Status;
  notes: string;
  fileIds?: string[];
  start?: string;
  due?: string;
};

/** A walk typed in by hand, added on top of what the phone recorded. */
export type Walk = { id: string; date: string; km: number; minutes?: number };

export const WORKOUTS = ['Gym', 'Run', 'Cycling', 'Yoga', 'Swimming', 'Sport', 'Other'] as const;
export type WorkoutType = (typeof WORKOUTS)[number];
export type Workout = { id: string; date: string; type: WorkoutType; minutes: number; notes: string };

export type Link = { id: string; url: string };
export type Subject = {
  id: string;
  name: string;
  finished: boolean;
  links: Link[];
  fileIds?: string[];
  due?: string;
  /** Hours of study planned in total; progress is measured against it. */
  hours?: number;
};
export type StudyLog = { id: string; subjectId: string; date: string; minutes: number };
/** Saved with the data, so it keeps counting while the app is closed. */
export type StudyTimer = { subjectId: string; savedMs: number; runningSince?: number; taskId?: string };

/** `name` has no ending; `ext` is the lower-case ending, such as "pdf". */
export type FileItem = {
  id: string;
  name: string;
  ext: string;
  size: number;
  addedOn: string;
  mime?: string;
  folderId?: string;
  /** The date it was put in the bin. */
  binnedOn?: string;
};
export type Folder = { id: string; name: string; parentId?: string };

export type Data = {
  version: 1;
  tasks: Task[];
  entries: Entry[];
  projects: Project[];
  walks: Walk[];
  workouts: Workout[];
  /** Daily km goal; undefined until the user sets one. */
  walkGoal?: number;
  /** The user has connected Apple Health or Health Connect. */
  healthOn: boolean;
  /** Km per day from the health service, kept so older days stay visible. */
  healthKm: Record<string, number>;
  subjects: Subject[];
  studyLogs: StudyLog[];
  /** Weekly study target in hours. */
  studyGoal?: number;
  timer?: StudyTimer;
  files: FileItem[];
  folders: Folder[];
  /** The owner's name for the greeting; undefined until changed in Settings. */
  name?: string;
  /** The date the last backup file was made. */
  lastBackup?: string;
};
export const emptyData: Data = { version: 1, tasks: [], entries: [], projects: [], walks: [], workouts: [], healthOn: false, healthKm: {}, subjects: [], studyLogs: [], files: [], folders: [] };

/** The first name shown comes from .env.local, which is never uploaded. */
export const ownerName = (d: Data) => d.name ?? process.env.EXPO_PUBLIC_OWNER_NAME ?? '';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

/** The next due date after both the current one and today. */
export function nextDue(task: Task, today: string): string | undefined {
  if (task.repeat === 'Never') return undefined;
  const from = task.due ?? today;
  const day = task.repeatDay ?? parseKey(from).d;
  for (let i = 1; ; i++) {
    const next =
      task.repeat === 'Daily' ? addDays(from, i) : task.repeat === 'Weekly' ? addDays(from, 7 * i) : addMonths(from, i, day);
    if (next > today) return next;
  }
}

/** Ticks a task off or reopens it. A repeating task gets its next occurrence. */
export function toggleTask(tasks: Task[], id: string, today: string, nextId: string): Task[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) return tasks;
  if (task.doneOn) {
    // Reopening takes back the occurrence it created, unless that one is done too.
    return tasks
      .filter((t) => !(t.id === task.nextId && !t.doneOn))
      .map((t) => (t.id === id ? { ...t, doneOn: undefined, nextId: undefined } : t));
  }
  const due = nextDue(task, today);
  const done = tasks.map((t) => (t.id === id ? { ...t, doneOn: today, nextId: due ? nextId : undefined } : t));
  if (!due) return done;
  return [
    ...done,
    {
      ...task,
      id: nextId,
      due,
      repeatDay: task.repeatDay ?? parseKey(task.due ?? today).d,
      subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
    },
  ];
}

export const isOverdue = (t: Task, today: string) => !t.doneOn && !!t.due && t.due < today;

export type When = 'All' | 'Today' | 'This week' | 'Overdue';
export function filterTasks(tasks: Task[], when: When, group: Group | 'All', today: string) {
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);
  return tasks.filter((t) => {
    if (group !== 'All' && t.group !== group) return false;
    if (when === 'Today') return t.due === today;
    if (when === 'This week') return !!t.due && t.due >= weekStart && t.due <= weekEnd;
    if (when === 'Overdue') return isOverdue(t, today);
    return true;
  });
}

/** Earliest due first, undated last; then highest priority. */
export function sortTasks(tasks: Task[]) {
  const when = (t: Task) => `${t.due ?? '9999'} ${t.time ?? '99:99'}`;
  return [...tasks].sort(
    (a, b) =>
      when(a).localeCompare(when(b)) ||
      PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority) ||
      a.name.localeCompare(b.name),
  );
}

export function findOverlaps(entries: Entry[], e: Pick<Entry, 'id' | 'date' | 'start' | 'end'>) {
  return entries.filter((x) => x.id !== e.id && x.date === e.date && x.start < e.end && x.end > e.start);
}

export function projectProgress(tasks: Task[], projectId: string) {
  const mine = tasks.filter((t) => t.projectId === projectId);
  const done = mine.filter((t) => t.doneOn).length;
  return { done, total: mine.length, ratio: mine.length ? done / mine.length : 0 };
}

/** Side-by-side columns for entries that overlap in the day view. */
export function layoutDay(entries: Entry[]) {
  const sorted = [...entries].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end));
  const out: { entry: Entry; col: number; cols: number }[] = [];
  let cluster: typeof out = [];
  let ends: string[] = [];
  let clusterEnd = '';
  const flush = () => {
    cluster.forEach((c) => (c.cols = ends.length));
    out.push(...cluster);
    cluster = [];
    ends = [];
    clusterEnd = '';
  };
  for (const entry of sorted) {
    if (cluster.length && entry.start >= clusterEnd) flush();
    let col = ends.findIndex((end) => end <= entry.start);
    if (col < 0) col = ends.length;
    ends[col] = entry.end;
    if (entry.end > clusterEnd) clusterEnd = entry.end;
    cluster.push({ entry, col, cols: 1 });
  }
  flush();
  return out;
}

/** Whether an open repeating task will come round again on a later date. */
export function repeatsOn(t: Task, date: string) {
  if (t.doneOn || t.repeat === 'Never' || !t.due || date <= t.due) return false;
  if (t.repeat === 'Daily') return true;
  if (t.repeat === 'Weekly') return weekdayIndex(date) === weekdayIndex(t.due);
  const { y, m, d } = parseKey(date);
  return d === Math.min(t.repeatDay ?? parseKey(t.due).d, daysInMonth(y, m));
}

export type DayItems = { repeats: Task[]; entries: Entry[]; tasks: Task[]; projects: { project: Project; kind: 'starts' | 'due' }[] };
export function itemsOn(data: Data, date: string): DayItems {
  return {
    entries: data.entries.filter((e) => e.date === date).sort((a, b) => a.start.localeCompare(b.start)),
    tasks: sortTasks(data.tasks.filter((t) => t.due === date)),
    repeats: sortTasks(data.tasks.filter((t) => repeatsOn(t, date))),
    projects: data.projects.flatMap((project) => [
      ...(project.start === date ? [{ project, kind: 'starts' as const }] : []),
      ...(project.due === date ? [{ project, kind: 'due' as const }] : []),
    ]),
  };
}

export const DEFAULT_TASK_TIME = '09:00';
/** iOS keeps at most 64 pending notifications, so only the soonest are scheduled. */
export const MAX_REMINDERS = 60;

export type Reminder = { id: string; title: string; body: string; at: Date };
export function upcomingReminders(data: Data, now: Date): Reminder[] {
  const before = (date: string, time: string, minutes: number) => {
    const d = toDate(date, time);
    d.setMinutes(d.getMinutes() - minutes);
    return d;
  };
  const list: Reminder[] = [];
  for (const t of data.tasks)
    if (!t.doneOn && t.due && t.reminder !== undefined)
      list.push({ id: `task-${t.id}`, title: t.name, body: t.group === 'Business' ? `${COMPANY} task` : `${t.group} task`, at: before(t.due, t.time ?? DEFAULT_TASK_TIME, t.reminder) });
  for (const e of data.entries)
    if (e.reminder !== undefined)
      list.push({ id: `entry-${e.id}`, title: e.title, body: 'On your calendar', at: before(e.date, e.start, e.reminder) });
  return list
    .filter((r) => r.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_REMINDERS);
}

export const durationMinutes = (e: Pick<Entry, 'start' | 'end'>) => toMinutes(e.end) - toMinutes(e.start);
