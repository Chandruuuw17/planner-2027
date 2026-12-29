import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pick, Source } from '../lib/fileStore';
import { fullName, formatSize, Kind, kindOf, searchFiles } from '../lib/files';
import type { FileItem } from '../lib/model';
import { useStore } from '../store';
import { color, space, type } from '../theme';
import { Divider } from './rows';
import { Button, Card, Field, Icon, IconButton, IconName, Input, Notice } from './ui';

export const kindIcon: Record<Kind, IconName> = { PDF: 'document-text-outline', Image: 'image-outline', Word: 'document-outline', Excel: 'grid-outline', Other: 'attach-outline' };

export const openFileScreen = (id: string) => router.push({ pathname: '/file', params: { id } });

export function FileRow({ file, detail, onPress, right }: { file: FileItem; detail?: string; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="button" onPress={onPress ?? (() => openFileScreen(file.id))} style={s.press}>
        <Icon name={kindIcon[kindOf(file)]} size={24} tint={color.brand} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.body} numberOfLines={2}>{fullName(file)}</Text>
          <Text style={type.small} numberOfLines={1}>{[formatSize(file.size), detail].filter(Boolean).join('  ·  ')}</Text>
        </View>
      </Pressable>
      {right}
    </View>
  );
}

const SOURCES: { source: Source; label: string; icon: IconName }[] = [
  { source: 'files', label: 'Files', icon: 'folder-open-outline' },
  { source: 'photos', label: 'Photos', icon: 'images-outline' },
  { source: 'camera', label: 'Camera', icon: 'camera-outline' },
];

/** The three ways to bring a file into the app. */
export function AddButtons({ folderId, onAdded }: { folderId?: string; onAdded: (files: FileItem[]) => void }) {
  const { addFiles } = useStore();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const add = async (source: Source) => {
    if (busy) return;
    setBusy(true);
    setProblem(undefined);
    try {
      const picked = await pick(source);
      if (picked === 'refused') return setProblem('The camera is off for this app. You can turn it on in your phone settings, or add a photo from Photos.');
      const { added, failed } = await addFiles(picked, folderId);
      if (failed) setProblem(`${failed === 1 ? 'One file' : `${failed} files`} could not be added. Check that the phone has free space.`);
      if (added.length) onAdded(added);
    } catch {
      setProblem('That could not be opened. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {SOURCES.map((x) => (
          <Pressable key={x.source} accessibilityRole="button" accessibilityLabel={`Add from ${x.label}`} accessibilityState={{ busy }} onPress={() => add(x.source)} style={({ pressed }) => [s.source, (pressed || busy) && { opacity: 0.6 }]}>
            <Icon name={x.icon} size={24} tint={color.brand} />
            <Text style={{ fontSize: 15, fontWeight: '600', color: color.brand }}>{x.label}</Text>
          </Pressable>
        ))}
      </View>
      {busy && <Text style={type.small}>Adding…</Text>}
      {problem && <Notice text={problem} />}
    </View>
  );
}

/** Files linked to a task, project or subject. The file itself is stored once. */
export function AttachField({ value = [], onChange }: { value?: string[]; onChange: (ids: string[]) => void }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  // A file in the bin keeps its link, so restoring it brings the link back.
  const linked = value.map((id) => data.files.find((f) => f.id === id)).filter((f): f is FileItem => !!f && !f.binnedOn);
  const others = searchFiles(data, text, 'All').filter((f) => !value.includes(f.id));
  const attach = (ids: string[]) => {
    onChange([...value, ...ids]);
    setOpen(false);
    setText('');
  };
  return (
    <Field label="Files">
      {linked.length > 0 && (
        <Card pad={false}>
          {linked.map((f, i) => (
            <Fragment key={f.id}>
              {i > 0 && <Divider />}
              <FileRow file={f} right={<IconButton name="close" label={`Remove ${fullName(f)}`} tint={color.muted} onPress={() => onChange(value.filter((id) => id !== f.id))} />} />
            </Fragment>
          ))}
        </Card>
      )}
      <Button kind="quiet" icon={open ? 'close' : 'attach'} label={open ? 'Close' : 'Attach a file'} onPress={() => setOpen(!open)} />
      {open && (
        <Card>
          <View style={{ gap: space.md }}>
            <AddButtons onAdded={(files) => attach(files.map((f) => f.id))} />
            {(others.length > 0 || !!text) && <Input value={text} onChangeText={setText} placeholder="Search your files" accessibilityLabel="Search your files" autoCorrect={false} />}
            {others.slice(0, 6).map((f) => (
              <FileRow key={f.id} file={f} onPress={() => attach([f.id])} />
            ))}
            {others.length > 6 && <Text style={type.small}>{others.length - 6} more. Search to find them.</Text>}
            {!!text && !others.length && <Text style={type.small}>No files match.</Text>}
          </View>
        </Card>
      )}
    </Field>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.sm },
  source: { flex: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: space.xs, borderRadius: 8, backgroundColor: color.brandSoft },
});
