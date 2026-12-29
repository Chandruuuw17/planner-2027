import { addDays, toDate } from './dates';
import type { Data, FileItem, Folder } from './model';

export const BIN_DAYS = 30;
export const KINDS = ['PDF', 'Image', 'Word', 'Excel', 'Other'] as const;
export type Kind = (typeof KINDS)[number];

const TYPES: Record<string, [Kind, string]> = {
  pdf: ['PDF', 'application/pdf'],
  jpg: ['Image', 'image/jpeg'],
  jpeg: ['Image', 'image/jpeg'],
  png: ['Image', 'image/png'],
  gif: ['Image', 'image/gif'],
  webp: ['Image', 'image/webp'],
  heic: ['Image', 'image/heic'],
  doc: ['Word', 'application/msword'],
  docx: ['Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['Excel', 'application/vnd.ms-excel'],
  xlsx: ['Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  csv: ['Excel', 'text/csv'],
};

/** Splits "Plan.v2.pdf" into its name and lower-case ending. */
export function splitName(name: string) {
  const m = /^(.+)\.([a-z0-9]{1,8})$/i.exec(name.trim());
  return m ? { base: m[1], ext: m[2].toLowerCase() } : { base: name.trim() || 'File', ext: '' };
}
export const kindOf = (f: Pick<FileItem, 'ext' | 'mime'>): Kind => TYPES[f.ext]?.[0] ?? (f.mime?.startsWith('image/') ? 'Image' : f.mime === 'application/pdf' ? 'PDF' : 'Other');
export const mimeOf = (f: Pick<FileItem, 'ext' | 'mime'>) => TYPES[f.ext]?.[1] ?? f.mime ?? 'application/octet-stream';
export const fullName = (f: Pick<FileItem, 'name' | 'ext'>) => (f.ext ? `${f.name}.${f.ext}` : f.name);

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${bytes ? Math.max(1, Math.round(bytes / 1024)) : 0} KB`;
  const mb = bytes / 1024 / 1024;
  return mb < 1024 ? `${mb < 10 ? Math.round(mb * 10) / 10 : Math.round(mb)} MB` : `${Math.round((mb / 1024) * 10) / 10} GB`;
}

export const kept = (data: Data) => data.files.filter((f) => !f.binnedOn);
/** Files in the bin still take up space, so they count. */
export const storageUsed = (data: Data) => data.files.reduce((n, f) => n + f.size, 0);

/** Adds " (2)", " (3)" … when the folder already has a file with that name. */
export function freeName(files: FileItem[], f: Pick<FileItem, 'id' | 'name' | 'ext' | 'folderId'>) {
  const taken = new Set(files.filter((x) => x.id !== f.id && !x.binnedOn && x.folderId === f.folderId).map((x) => fullName(x).toLowerCase()));
  let name = f.name;
  for (let n = 2; taken.has(fullName({ name, ext: f.ext }).toLowerCase()); n++) name = `${f.name} (${n})`;
  return name;
}

/** The folders from the top down to `id`. */
export function folderPath(folders: Folder[], id?: string): Folder[] {
  const path: Folder[] = [];
  for (let f = folders.find((x) => x.id === id); f && !path.includes(f); f = folders.find((x) => x.id === f!.parentId)) path.unshift(f);
  return path;
}
export const pathLabel = (folders: Folder[], id?: string) => folderPath(folders, id).map((f) => f.name).join(' / ') || 'All files';
/** A folder and everything below it. */
export const withInside = (folders: Folder[], id: string) => new Set(folders.filter((f) => folderPath(folders, f.id).some((x) => x.id === id)).map((f) => f.id));

export function searchFiles(data: Data, text: string, kind: Kind | 'All') {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return kept(data)
    .filter((f) => (kind === 'All' || kindOf(f) === kind) && words.every((w) => fullName(f).toLowerCase().includes(w)))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
}

/** Removes the folder and those inside it; their files go to the bin. */
export function deleteFolder(data: Data, id: string, today: string): Data {
  const gone = withInside(data.folders, id);
  return {
    ...data,
    folders: data.folders.filter((f) => !gone.has(f.id)),
    files: data.files.map((f) => (f.folderId && gone.has(f.folderId) && !f.binnedOn ? { ...f, binnedOn: today } : f)),
  };
}

/** Back to its folder, or to the top when that folder is gone. */
export function restoreFile(data: Data, id: string): Data {
  const files = data.files.map((f) => {
    if (f.id !== id) return f;
    const back = { ...f, binnedOn: undefined, folderId: data.folders.some((x) => x.id === f.folderId) ? f.folderId : undefined };
    return { ...back, name: freeName(data.files, back) };
  });
  return { ...data, files };
}

export const daysLeft = (binnedOn: string, today: string) =>
  Math.round((toDate(addDays(binnedOn, BIN_DAYS)).getTime() - toDate(today).getTime()) / 86_400_000);
export const expired = (data: Data, today: string) => data.files.filter((f) => f.binnedOn && daysLeft(f.binnedOn, today) <= 0);
