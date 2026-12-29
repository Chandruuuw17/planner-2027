import type { FileItem } from '../lib/model';

// Only Android needs its own viewer; see Viewer.android.tsx.
export function Viewer(_: { file: FileItem; onFail: () => void }) {
  return null;
}
