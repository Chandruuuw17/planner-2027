import { emptyData, type Data, type FileItem } from './model';
import { MAX_ZIP, readEntry, readZip, type Reader, type Writer, type ZipEntry, ZipWriter } from './zip';

const APP = 'planner-2027';
const LIST = 'planner.json';

export type Problem = 'not-backup' | 'newer' | 'damaged' | 'too-big' | 'no-space';
export class BackupError extends Error {
  constructor(public problem: Problem) {
    super(problem);
  }
}

/** What a phone or the browser preview provides. */
export type FileAccess = {
  open: (f: FileItem) => Promise<Reader | undefined>;
  /** Writes a stored file under a temporary name until it is known to be whole. */
  create: (f: FileItem) => Promise<{ write: (b: Uint8Array) => Promise<void>; commit: () => Promise<void>; cancel: () => void }>;
  remove: (f: FileItem) => void;
  freeSpace: () => number;
};

const entryName = (f: Pick<FileItem, 'id' | 'ext'>) => `files/${f.ext ? `${f.id}.${f.ext}` : f.id}`;

export function checkSize(data: Data, free: number) {
  const total = data.files.reduce((n, f) => n + f.size, 0);
  if (total > MAX_ZIP) throw new BackupError('too-big');
  if (total * 1.05 + 1e7 > free) throw new BackupError('no-space');
  return total;
}

export async function writeBackup(data: Data, today: string, out: Writer, files: FileAccess, onProgress: (ratio: number) => void) {
  const total = checkSize(data, files.freeSpace());
  const zip = new ZipWriter(out);
  const json = new TextEncoder().encode(JSON.stringify({ app: APP, version: data.version, madeOn: today, data }));
  await zip.add(LIST, { size: json.length, read: async (at, n) => json.subarray(at, at + n) });
  let done = 0;
  for (const f of data.files) {
    const from = await files.open(f);
    if (!from) continue; // already missing on this phone
    try {
      await zip.add(entryName(f), from, (n) => onProgress(Math.min(1, (done += n) / (total || 1))));
    } finally {
      from.close();
    }
  }
  await zip.finish();
}

export type Backup = { madeOn: string; data: Data; missing: number; entries: Map<string, ZipEntry> };

const LISTS = ['tasks', 'entries', 'projects', 'walks', 'workouts', 'subjects', 'studyLogs', 'files', 'folders'] as const;

/** Reads a backup's contents without changing anything on the phone. */
export async function inspectBackup(r: Reader): Promise<Backup> {
  const all = await readZip(r).catch(() => {
    throw new BackupError('not-backup');
  });
  const entries = new Map(all.map((e) => [e.name, e]));
  const list = entries.get(LIST);
  if (!list) throw new BackupError('not-backup');

  let raw: { app?: string; version?: number; madeOn?: string; data?: Partial<Data> };
  try {
    const json = new Uint8Array(list.size);
    let at = 0;
    await readEntry(r, list, async (b) => {
      json.set(b, at);
      at += b.length;
    });
    raw = JSON.parse(new TextDecoder().decode(json));
  } catch {
    throw new BackupError('damaged');
  }
  if (raw?.app !== APP || !raw.data) throw new BackupError('not-backup');
  if (raw.version !== emptyData.version) throw new BackupError('newer');

  const data: Data = { ...emptyData, ...raw.data };
  const listsOk = LISTS.every((k) => Array.isArray(data[k]) && data[k].every((x) => typeof x?.id === 'string'));
  // Ids and endings become file names, so nothing but letters and digits may pass.
  const namesOk = listsOk && data.files.every((f) => /^[a-z0-9]+$/.test(f.id) && /^[a-z0-9]{0,8}$/.test(f.ext));
  if (!namesOk || typeof data.healthKm !== 'object' || !data.healthKm) throw new BackupError('damaged');

  return {
    madeOn: raw.madeOn ?? '',
    entries,
    missing: data.files.filter((f) => !entries.has(entryName(f))).length,
    // A new phone has to give health access itself, and an old timer must not still be running.
    data: { ...data, healthOn: false, timer: undefined, lastBackup: raw.madeOn },
  };
}

/**
 * Copies the backup's files onto the phone. Nothing already there is touched:
 * if this fails, what it added is taken away again and the phone is as before.
 */
export async function restoreFiles(r: Reader, backup: Backup, current: Data, files: FileAccess, onProgress: (ratio: number) => void) {
  const total = checkSize(backup.data, files.freeSpace());
  const had = new Set(current.files.map((f) => f.id));
  const added: FileItem[] = [];
  let done = 0;
  try {
    for (const f of backup.data.files) {
      const entry = backup.entries.get(entryName(f));
      if (!entry) continue;
      const here = await files.open(f);
      const same = here?.size === entry.size;
      here?.close();
      if (same) {
        onProgress(Math.min(1, (done += entry.size) / (total || 1)));
        continue;
      }
      const to = await files.create(f);
      try {
        await readEntry(r, entry, async (b) => {
          await to.write(b);
          onProgress(Math.min(1, (done += b.length) / (total || 1)));
        });
        await to.commit();
        if (!had.has(f.id)) added.push(f);
      } catch (e) {
        to.cancel();
        throw e;
      }
    }
  } catch (e) {
    added.forEach(files.remove);
    throw e instanceof BackupError ? e : new BackupError('damaged');
  }
}
