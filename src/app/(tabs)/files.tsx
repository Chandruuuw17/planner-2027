import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { AddButtons, FileRow } from '../../components/files';
import { Divider } from '../../components/rows';
import { Button, Card, Chip, DeleteButton, Empty, Icon, IconButton, Input, Screen, Segmented } from '../../components/ui';
import { BIN_DAYS, daysLeft, folderPath, formatSize, fullName, Kind, KINDS, kept, pathLabel, searchFiles, storageUsed, withInside } from '../../lib/files';
import { useStore } from '../../store';
import { color, space, type } from '../../theme';

const PARTS = ['Files', 'Bin'] as const;

export default function Files() {
  const { data } = useStore();
  const [part, setPart] = useState<(typeof PARTS)[number]>('Files');
  const [picked, setFolder] = useState<string>();
  const [adding, setAdding] = useState(false);
  const folder = data.folders.find((f) => f.id === picked);

  // Android's back button leaves the folder before it leaves the app.
  const parent = folder?.parentId;
  const inFolder = !!folder && part === 'Files';
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (inFolder) setFolder(parent);
        return inFolder;
      });
      return () => sub.remove();
    }, [inFolder, parent]),
  );

  return (
    <Screen
      title="File Management"
      action={part === 'Files' && <Button icon={adding ? 'close' : 'add'} label={adding ? 'Close' : 'Add'} onPress={() => setAdding(!adding)} />}
      top={<Segmented options={PARTS} value={part} onChange={setPart} />}
    >
      {part === 'Files' && adding && (
        <Card>
          <View style={{ gap: space.md }}>
            <Text style={type.label}>Add to {pathLabel(data.folders, folder?.id)}</Text>
            <AddButtons folderId={folder?.id} onAdded={() => setAdding(false)} />
            <Button
              kind="quiet"
              icon="folder-outline"
              label="New folder"
              onPress={() => {
                setAdding(false);
                router.push({ pathname: '/folder', params: { id: 'new', ...(folder && { parentId: folder.id }) } });
              }}
            />
          </View>
        </Card>
      )}
      {part === 'Files' ? <Browse folderId={folder?.id} onFolder={setFolder} /> : <Bin />}
    </Screen>
  );
}

function Browse({ folderId, onFolder }: { folderId?: string; onFolder: (id?: string) => void }) {
  const { data } = useStore();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind | 'All'>('All');
  const all = kept(data);
  if (!all.length && !data.folders.length)
    return <Empty icon="folder-outline" title="No files yet" text="Tap Add to store documents and photos here. They stay on this phone, and you can attach them to tasks, projects and subjects." />;

  const searching = !!text.trim() || kind !== 'All';
  const path = folderPath(data.folders, folderId);
  const found = searchFiles(data, text, kind);
  const files = searching ? found : found.filter((f) => f.folderId === folderId || (!folderId && !data.folders.some((x) => x.id === f.folderId)));
  const folders = searching ? [] : data.folders.filter((f) => f.parentId === folderId).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <View style={{ gap: space.sm }}>
        <Input value={text} onChangeText={setText} placeholder="Search all files" accessibilityLabel="Search all files" autoCorrect={false} clearButtonMode="while-editing" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
          {(['All', ...KINDS] as const).map((k) => (
            <Chip key={k} label={k} on={k === kind} onPress={() => setKind(k)} />
          ))}
        </ScrollView>
      </View>
      {!searching && folderId && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <IconButton name="chevron-back" label="Back to the folder above" onPress={() => onFolder(path.at(-2)?.id)} />
          <Text style={[type.heading, { flex: 1 }]} numberOfLines={2}>{pathLabel(data.folders, folderId)}</Text>
          <IconButton name="create-outline" label="Edit folder" onPress={() => router.push({ pathname: '/folder', params: { id: folderId } })} />
        </View>
      )}
      {folders.length > 0 && (
        <Card pad={false}>
          {folders.map((f, i) => {
            const inside = withInside(data.folders, f.id);
            const n = all.filter((x) => x.folderId && inside.has(x.folderId)).length;
            return (
              <Fragment key={f.id}>
                {i > 0 && <Divider />}
                <Pressable accessibilityRole="button" accessibilityLabel={`Open folder ${f.name}`} onPress={() => onFolder(f.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg }}>
                  <Icon name="folder" size={24} tint={color.today} />
                  <Text style={[type.strong, { flex: 1 }]}>{f.name}</Text>
                  <Text style={type.small}>{n === 1 ? '1 file' : `${n} files`}</Text>
                  <Icon name="chevron-forward" size={18} />
                </Pressable>
              </Fragment>
            );
          })}
        </Card>
      )}
      {files.length > 0 ? (
        <Card pad={false}>
          {files.map((f, i) => (
            <Fragment key={f.id}>
              {i > 0 && <Divider />}
              <FileRow file={f} detail={searching ? pathLabel(data.folders, f.folderId) : undefined} />
            </Fragment>
          ))}
        </Card>
      ) : (
        !folders.length && <Text style={[type.body, { color: color.muted }]}>{searching ? 'No files match.' : 'This folder is empty.'}</Text>
      )}
      <Text style={type.small}>{all.length === 1 ? '1 file' : `${all.length} files`}. {formatSize(storageUsed(data))} used, including the bin.</Text>
    </>
  );
}

function Bin() {
  const { data, today, restore, deleteForever } = useStore();
  const files = data.files.filter((f) => f.binnedOn).sort((a, b) => b.binnedOn!.localeCompare(a.binnedOn!));
  if (!files.length) return <Empty icon="trash-outline" title="The bin is empty" text={`Deleted files wait here for ${BIN_DAYS} days, so you can bring them back.`} />;
  return (
    <>
      <Card pad={false}>
        {files.map((f, i) => {
          const n = daysLeft(f.binnedOn!, today);
          return (
            <Fragment key={f.id}>
              {i > 0 && <Divider />}
              <FileRow file={f} detail={`${n} ${n === 1 ? 'day' : 'days'} left`} right={<IconButton name="arrow-undo-outline" label={`Restore ${fullName(f)}`} onPress={() => restore(f.id)} />} />
            </Fragment>
          );
        })}
      </Card>
      <DeleteButton label="Empty the bin" onDelete={() => deleteForever(files)} />
    </>
  );
}
