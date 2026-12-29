// Browser preview: the backup is built in memory and downloaded.
import type { FileAccess } from './backup';
import { pick, remove, setBlob, uriOf } from './fileStore.web';
import type { Reader, Writer } from './zip';

const read = async (uri: string): Promise<Reader> => {
  const b = new Uint8Array(await (await fetch(uri)).arrayBuffer());
  return { size: b.length, read: async (at, n) => b.slice(at, at + n), close: () => {} };
};

export const files: FileAccess = {
  open: async (f) => {
    const uri = uriOf(f);
    return uri ? read(uri) : undefined;
  },
  create: async (f) => {
    const parts: BlobPart[] = [];
    return { write: async (b) => void parts.push(b.slice()), commit: async () => setBlob(f, new Blob(parts)), cancel: () => {} };
  },
  remove,
  freeSpace: () => Infinity,
};

export async function exportFile(name: string, fill: (out: Writer) => Promise<void>) {
  const parts: { at: number; b: Uint8Array<ArrayBuffer> }[] = [];
  let end = 0;
  await fill({
    write: async (b) => {
      parts.push({ at: end, b: b.slice() });
      end += b.length;
    },
    patch: async (at, b) => {
      const p = parts.find((x) => at >= x.at && at < x.at + x.b.length)!;
      p.b.set(b, at - p.at);
    },
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(parts.map((p) => p.b)));
  a.download = name;
  a.click();
}

export async function pickBackup() {
  const r = await pick('files');
  return r !== 'refused' && r.length ? read(r[0].uri) : undefined;
}
