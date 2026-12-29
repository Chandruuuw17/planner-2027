// The files themselves. They live in the app's own private folder, named by id;
// everything shown on screen (name, folder, size) is in the store.
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { fullName, kindOf, mimeOf } from './files';
import type { FileItem } from './model';

export type Source = 'files' | 'photos' | 'camera';
export type Picked = { name?: string; mime?: string; uri: string };
type Stored = Pick<FileItem, 'id' | 'ext'>;

// Built each time: iPhone changes the app's folder path with every update.
export const folder = () => new Directory(Paths.document, 'files');
export const fileOf = (f: Stored) => new File(folder(), f.ext ? `${f.id}.${f.ext}` : f.id);

export async function pick(source: Source): Promise<Picked[] | 'refused'> {
  if (source === 'files') {
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    return (r.assets ?? []).map((a) => ({ name: a.name, mime: a.mimeType, uri: a.uri }));
  }
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'refused';
  const r =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true });
  return (r.assets ?? []).map((a) => ({ name: source === 'camera' ? undefined : (a.fileName ?? undefined), mime: a.mimeType, uri: a.uri }));
}

/** Copies a picked file into the app and returns its size. */
export async function keep(picked: Picked, f: Stored): Promise<number> {
  folder().create({ intermediates: true, idempotent: true });
  const from = new File(picked.uri);
  const to = fileOf(f);
  try {
    await from.copy(to);
  } catch (e) {
    remove(f); // never leave half a file behind
    throw e;
  }
  try {
    from.delete(); // only the picker's temporary copy
  } catch {}
  return to.size;
}

export function remove(f: Stored) {
  try {
    const file = fileOf(f);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('A file could not be removed', e);
  }
}

export const uriOf = (f: Stored) => {
  const file = fileOf(f);
  return file.exists ? file.uri : undefined;
};
export const readBase64 = (f: Stored) => fileOf(f).base64();

const VIEWER_LIMIT = 20 * 1024 * 1024;
/** Android has no built-in viewer, so PDFs and photos open in ours. */
export const usesViewer = (f: FileItem) => Platform.OS === 'android' && ['PDF', 'Image'].includes(kindOf(f)) && f.size <= VIEWER_LIMIT;

/** iPhone's built-in viewer, or another app on Android. False when nothing can open it. */
export async function openFile(f: FileItem): Promise<boolean> {
  const file = fileOf(f);
  const mimeType = mimeOf(f);
  if (!(await file.canPreview({ mimeType }))) return false;
  await file.preview({ mimeType, title: fullName(f) });
  return true;
}
