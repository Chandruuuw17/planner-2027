// Browser preview only: files last until the page is reloaded.
import * as DocumentPicker from 'expo-document-picker';
import type { FileItem } from './model';
import type { Picked, Source } from './fileStore';

const urls = new Map<string, string>();
type Stored = Pick<FileItem, 'id' | 'ext'>;

export async function pick(_: Source): Promise<Picked[] | 'refused'> {
  const r = await DocumentPicker.getDocumentAsync({ multiple: true });
  return (r.assets ?? []).map((a) => ({ name: a.name, mime: a.mimeType, uri: a.file ? URL.createObjectURL(a.file) : a.uri }));
}
export async function keep(picked: Picked, f: Stored) {
  const blob = await (await fetch(picked.uri)).blob();
  urls.set(f.id, picked.uri);
  return blob.size;
}
export const remove = (f: Stored) => void urls.delete(f.id);
export const setBlob = (f: Stored, b: Blob) => void urls.set(f.id, URL.createObjectURL(b));
export const uriOf = (f: Stored) => urls.get(f.id);
export const readBase64 = async (_: Stored) => '';
export const usesViewer = (_: FileItem) => false;
export const openFile = async (f: FileItem) => !!window.open(urls.get(f.id));
