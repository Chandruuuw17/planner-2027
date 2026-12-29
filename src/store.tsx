import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { addDays, todayKey } from './lib/dates';
import { deleteFolder, expired, freeName, restoreFile, splitName } from './lib/files';
import { keep, Picked, remove } from './lib/fileStore';
import { mergeHealth, HEALTH_DAYS } from './lib/fitness';
import { health, HealthResult } from './lib/health';
import { Data, emptyData, Entry, FileItem, Folder, newId, Project, StudyLog, StudyTimer, Subject, Task, toggleTask, upsert, Walk, Workout } from './lib/model';
import { syncReminders } from './lib/reminders';

const KEY = 'planner-2027';

type Store = {
  data: Data;
  today: string;
  saveFailed: boolean;
  saveTask: (t: Task) => void;
  toggle: (id: string) => void;
  removeTask: (id: string) => void;
  saveEntry: (e: Entry) => void;
  removeEntry: (id: string) => void;
  saveProject: (p: Project) => void;
  removeProject: (id: string) => void;
  saveWalk: (w: Walk) => void;
  removeWalk: (id: string) => void;
  saveWorkout: (w: Workout) => void;
  removeWorkout: (id: string) => void;
  setWalkGoal: (km?: number) => void;
  saveSubject: (s: Subject) => void;
  removeSubject: (id: string) => void;
  saveLog: (l: StudyLog) => void;
  removeLog: (id: string) => void;
  setStudyGoal: (hours?: number) => void;
  setTimer: (t?: StudyTimer) => void;
  /** Copies picked files in. `failed` counts those that could not be copied. */
  addFiles: (picked: Picked[], folderId?: string) => Promise<{ added: FileItem[]; failed: number }>;
  saveFile: (f: FileItem) => void;
  binFile: (id: string) => void;
  restore: (id: string) => void;
  deleteForever: (files: FileItem[]) => void;
  saveFolder: (f: Folder) => void;
  removeFolder: (id: string) => void;
  /** Saves a restored planner, then clears away files it does not have. */
  replaceData: (d: Data) => Promise<void>;
  noteBackup: () => void;
  setName: (name: string) => void;
  /** True when the last read of the health service failed. */
  healthFailed: boolean;
  connectHealth: () => Promise<HealthResult>;
  disconnectHealth: () => void;
};

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore needs StoreProvider');
  return s;
}

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: (state: 'loading' | 'failed') => ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState(todayKey);
  const [healthFailed, setHealthFailed] = useState(false);
  const loaded = useRef<Data | null>(null);
  const writes = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const d: Data = raw ? { ...emptyData, ...JSON.parse(raw) } : emptyData;
        loaded.current = d;
        setData(d);
        syncReminders(d);
      })
      // Never start empty after a failed read: the next save would wipe the data.
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    const tick = () => setToday(todayKey());
    const timer = setInterval(tick, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!data || data === loaded.current) return;
    const json = JSON.stringify(data);
    writes.current = writes.current
      .then(() => AsyncStorage.setItem(KEY, json))
      .then(() => setSaveFailed(false))
      .catch(() => setSaveFailed(true));
    const timer = setTimeout(() => syncReminders(data), 500);
    return () => clearTimeout(timer);
  }, [data]);

  const change = useCallback((fn: (d: Data) => Data) => setData((d) => d && fn(d)), []);

  const readHealth = useCallback(async () => {
    const to = todayKey();
    const from = addDays(to, 1 - HEALTH_DAYS);
    try {
      const days = await health.readDays(from, to);
      setHealthFailed(false);
      change((d) => (d.healthOn ? { ...d, healthKm: mergeHealth(d.healthKm, days, from) } : d));
    } catch {
      setHealthFailed(true);
    }
  }, [change]);

  const deleteForever = useCallback(
    (files: FileItem[]) => {
      const gone = new Set(files.map((f) => f.id));
      change((d) => ({ ...d, files: d.files.filter((f) => !gone.has(f.id)) }));
      files.forEach(remove);
    },
    [change],
  );

  // Empties what has been in the bin for 30 days.
  useEffect(() => {
    const old = data ? expired(data, today) : [];
    if (old.length) deleteForever(old);
  }, [data, today, deleteForever]);

  // Read on opening the app and each time it returns to the front.
  const healthOn = !!data?.healthOn;
  useEffect(() => {
    if (!healthOn) return;
    readHealth();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && readHealth());
    return () => sub.remove();
  }, [healthOn, readHealth]);

  const store = useMemo<Store | null>(
    () =>
      data && {
        data,
        today,
        saveFailed,
        healthFailed,
        connectHealth: async () => {
          const result = await health.connect().catch((): HealthResult => 'failed');
          if (result === 'connected') change((d) => ({ ...d, healthOn: true }));
          return result;
        },
        // Distances already read are removed too: disconnecting means the app keeps none of it.
        disconnectHealth: () => {
          setHealthFailed(false);
          change((d) => ({ ...d, healthOn: false, healthKm: {} }));
        },
        saveWalk: (w) => change((d) => ({ ...d, walks: upsert(d.walks, w) })),
        removeWalk: (id) => change((d) => ({ ...d, walks: d.walks.filter((w) => w.id !== id) })),
        saveWorkout: (w) => change((d) => ({ ...d, workouts: upsert(d.workouts, w) })),
        removeWorkout: (id) => change((d) => ({ ...d, workouts: d.workouts.filter((w) => w.id !== id) })),
        replaceData: async (next) => {
          const old = data.files;
          // On disk first: if this fails, nothing has changed.
          const write = writes.current.then(() => AsyncStorage.setItem(KEY, JSON.stringify(next)));
          writes.current = write.catch(() => {});
          await write;
          setData(next);
          const kept = new Set(next.files.map((f) => f.id));
          old.filter((f) => !kept.has(f.id)).forEach(remove);
        },
        setName: (name) => change((d) => ({ ...d, name })),
        noteBackup: () => change((d) => ({ ...d, lastBackup: todayKey() })),
        addFiles: async (picked, folderId) => {
          const added: FileItem[] = [];
          for (const p of picked) {
            const day = todayKey();
            const { base, ext } = splitName(p.name ?? `Photo ${day}.jpg`);
            const f = { id: newId(), name: base, ext, mime: p.mime, folderId, addedOn: day };
            try {
              added.push({ ...f, size: await keep(p, f) });
            } catch (e) {
              console.warn('A file could not be added', e);
            }
          }
          change((d) => added.reduce((x, f) => ({ ...x, files: [...x.files, { ...f, name: freeName(x.files, f) }] }), d));
          return { added, failed: picked.length - added.length };
        },
        saveFile: (f) => change((d) => ({ ...d, files: upsert(d.files, { ...f, name: freeName(d.files, f) }) })),
        binFile: (id) => change((d) => ({ ...d, files: d.files.map((f) => (f.id === id ? { ...f, binnedOn: todayKey() } : f)) })),
        restore: (id) => change((d) => restoreFile(d, id)),
        deleteForever,
        saveFolder: (f) => change((d) => ({ ...d, folders: upsert(d.folders, f) })),
        removeFolder: (id) => change((d) => deleteFolder(d, id, todayKey())),
        saveSubject: (x) => change((d) => ({ ...d, subjects: upsert(d.subjects, x) })),
        // Sessions stay as Learning tasks, and studied time stays in the totals.
        removeSubject: (id) =>
          change((d) => ({
            ...d,
            subjects: d.subjects.filter((x) => x.id !== id),
            tasks: d.tasks.map((t) => (t.subjectId === id ? { ...t, subjectId: undefined } : t)),
          })),
        saveLog: (l) => change((d) => ({ ...d, studyLogs: upsert(d.studyLogs, l) })),
        removeLog: (id) => change((d) => ({ ...d, studyLogs: d.studyLogs.filter((l) => l.id !== id) })),
        setStudyGoal: (studyGoal) => change((d) => ({ ...d, studyGoal })),
        setTimer: (timer) => change((d) => ({ ...d, timer })),
        setWalkGoal: (walkGoal) => change((d) => ({ ...d, walkGoal })),
        saveTask: (t) => change((d) => ({ ...d, tasks: upsert(d.tasks, t) })),
        toggle: (id) => {
          const nextId = newId();
          change((d) => ({ ...d, tasks: toggleTask(d.tasks, id, todayKey(), nextId) }));
        },
        removeTask: (id) => change((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) })),
        saveEntry: (e) => change((d) => ({ ...d, entries: upsert(d.entries, e) })),
        removeEntry: (id) => change((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) })),
        saveProject: (p) => change((d) => ({ ...d, projects: upsert(d.projects, p) })),
        // Tasks and entries outlive their project; they only lose the link.
        removeProject: (id) =>
          change((d) => ({
            ...d,
            projects: d.projects.filter((p) => p.id !== id),
            tasks: d.tasks.map((t) => (t.projectId === id ? { ...t, projectId: undefined } : t)),
            entries: d.entries.map((e) => (e.projectId === id ? { ...e, projectId: undefined } : e)),
          })),
      },
    [data, today, saveFailed, healthFailed, change, deleteForever],
  );

  if (!store) return <>{fallback(failed ? 'failed' : 'loading')}</>;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
