import * as DocumentPicker from 'expo-document-picker';
import { File, FileMode, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import type { FileAccess } from './backup';
import { fileOf, folder, remove } from './fileStore';
import type { Reader, Writer } from './zip';

function reader(file: File): Reader {
  const h = file.open(FileMode.ReadOnly);
  return {
    size: h.size ?? 0,
    read: (offset, length) => {
      h.offset = offset;
      return h.readBytes(length);
    },
    close: () => h.close(),
  };
}

export const files: FileAccess = {
  open: async (f) => {
    const file = fileOf(f);
    return file.exists ? reader(file) : undefined;
  },
  create: async (f) => {
    folder().create({ intermediates: true, idempotent: true });
    const part = new File(folder(), `${f.id}.part`);
    part.create({ overwrite: true });
    const h = part.open(FileMode.WriteOnly);
    let open = true;
    const close = () => {
      if (open) h.close();
      open = false;
    };
    return {
      write: (b) => h.writeBytes(b),
      commit: async () => {
        close();
        remove(f);
        await part.move(fileOf(f));
      },
      cancel: () => {
        close();
        if (part.exists) part.delete();
      },
    };
  },
  remove,
  freeSpace: () => Paths.availableDiskSpace,
};

/** Makes the file, then opens the phone's share sheet to choose where it goes. */
export async function exportFile(name: string, fill: (out: Writer) => Promise<void>) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  const h = file.open(FileMode.ReadWrite);
  let end = 0;
  try {
    await fill({
      write: async (b) => {
        h.offset = end;
        await h.writeBytes(b);
        end += b.length;
      },
      patch: async (at, b) => {
        h.offset = at;
        await h.writeBytes(b);
      },
    });
  } catch (e) {
    h.close();
    file.delete();
    throw e;
  }
  h.close();
  if (!(await isAvailableAsync())) throw new Error('Sharing is not available');
  // The copy stays in the cache: the app receiving it may still be reading. The next one replaces it.
  await shareAsync(file.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: 'Save your backup' });
}

export async function pickBackup(): Promise<Reader | undefined> {
  const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (r.canceled) return undefined;
  const file = new File(r.assets[0].uri);
  const from = reader(file);
  return {
    ...from,
    close: () => {
      from.close();
      try {
        file.delete(); // only the picker's temporary copy
      } catch {}
    },
  };
}
