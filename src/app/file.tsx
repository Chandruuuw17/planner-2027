import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { FolderField } from '../components/FolderField';
import { kindIcon } from '../components/files';
import { Divider, openTask, Row } from '../components/rows';
import { Button, Card, DeleteButton, Empty, Field, FormScreen, Icon, Input, Notice } from '../components/ui';
import { formatDate } from '../lib/dates';
import { openFile, uriOf, usesViewer } from '../lib/fileStore';
import { daysLeft, formatSize, fullName, kindOf } from '../lib/files';
import type { FileItem } from '../lib/model';
import { useStore } from '../store';
import { color, radius, space, type } from '../theme';

export default function FileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useStore();
  const file = data.files.find((f) => f.id === id);
  // Stays blank for the moment in which a deleted file's screen closes.
  if (!file) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  return <Details file={file} />;
}

function Details({ file }: { file: FileItem }) {
  const { data, today, saveFile, binFile, restore, deleteForever } = useStore();
  const [name, setName] = useState(file.name);
  const [folderId, setFolderId] = useState(file.folderId);
  const [problem, setProblem] = useState<string>();
  const uri = useMemo(() => uriOf(file), [file]);
  const [broken, setBroken] = useState(false);
  const image = kindOf(file) === 'Image' && uri && !broken;

  const uses = [
    ...data.projects.filter((x) => x.fileIds?.includes(file.id)).map((x) => ({ id: x.id, name: x.name, kind: 'Project', open: () => router.push({ pathname: '/project', params: { id: x.id } }) })),
    ...data.subjects.filter((x) => x.fileIds?.includes(file.id)).map((x) => ({ id: x.id, name: x.name, kind: 'Subject', open: () => router.push({ pathname: '/subject', params: { id: x.id } }) })),
    ...data.tasks.filter((x) => x.fileIds?.includes(file.id) && !x.doneOn).map((x) => ({ id: x.id, name: x.name, kind: 'Task', open: () => openTask(x.id) })),
  ];

  const open = async () => {
    setProblem(undefined);
    if (usesViewer(file)) return router.push({ pathname: '/view', params: { id: file.id } });
    try {
      if (!(await openFile(file))) setProblem(Platform.OS === 'android' ? 'No app on this phone can open this file. Install one that can, such as Google Docs or Sheets.' : 'This kind of file cannot be opened on this phone.');
    } catch {
      setProblem('The file could not be opened.');
    }
  };

  const footer = file.binnedOn ? (
    <>
      <DeleteButton
        label="Delete forever"
        onDelete={() => {
          router.back();
          deleteForever([file]);
        }}
      />
      <Button
        grow
        label="Restore"
        onPress={() => {
          restore(file.id);
          router.back();
        }}
      />
    </>
  ) : (
    <>
      <DeleteButton
        onDelete={() => {
          binFile(file.id);
          router.back();
        }}
      />
      <Button
        grow
        label="Save changes"
        onPress={() => {
          saveFile({ ...file, name: name.trim() || file.name, folderId });
          router.back();
        }}
      />
    </>
  );

  return (
    <FormScreen footer={footer}>
      {!uri ? (
        <Empty icon="alert-circle-outline" title="File not found" text={Platform.OS === 'web' ? 'The browser preview forgets files when the page reloads.' : 'Its details are here, but the file itself is no longer on this phone.'} />
      ) : (
        <View style={{ gap: space.md }}>
          <Card pad={false}>
            {image ? (
              <Image source={{ uri }} onError={() => setBroken(true)} resizeMode="contain" accessibilityLabel={fullName(file)} style={{ width: '100%', height: 280, backgroundColor: color.sunken, borderRadius: radius.sm }} />
            ) : (
              <View style={{ alignItems: 'center', gap: space.sm, padding: space.xl }}>
                <Icon name={kindIcon[kindOf(file)]} size={56} tint={color.brand} />
                <Text style={[type.strong, { textAlign: 'center' }]}>{fullName(file)}</Text>
              </View>
            )}
          </Card>
          <Button kind="quiet" icon="open-outline" label="Open file" onPress={open} />
        </View>
      )}
      {problem && <Notice text={problem} />}
      {file.binnedOn ? (
        <Notice text={`In the bin. It will be deleted forever in ${daysLeft(file.binnedOn, today)} ${daysLeft(file.binnedOn, today) === 1 ? 'day' : 'days'}.`} />
      ) : (
        <>
          <Field label="Name">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Input value={name} onChangeText={setName} accessibilityLabel="File name" style={{ flex: 1 }} />
              {!!file.ext && <Text style={type.label}>.{file.ext}</Text>}
            </View>
          </Field>
          <FolderField label="Folder" value={folderId} onChange={setFolderId} />
        </>
      )}
      {uses.length > 0 && (
        <Field label="Used in">
          <Card pad={false}>
            {uses.map((u, i) => (
              <Fragment key={u.id}>
                {i > 0 && <Divider />}
                <Row title={u.name} value={u.kind} onPress={u.open} />
              </Fragment>
            ))}
          </Card>
        </Field>
      )}
      <Text style={type.small}>{formatSize(file.size)}, added {formatDate(file.addedOn, true)}</Text>
    </FormScreen>
  );
}
