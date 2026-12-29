import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { FolderField } from '../components/FolderField';
import { Button, DeleteButton, Field, FormScreen, Input, Notice } from '../components/ui';
import { kept, withInside } from '../lib/files';
import { newId } from '../lib/model';
import { useStore } from '../store';
import { type } from '../theme';

export default function FolderForm() {
  const { id, parentId: parentParam } = useLocalSearchParams<{ id?: string; parentId?: string }>();
  const { data, saveFolder, removeFolder } = useStore();
  const saved = data.folders.find((f) => f.id === id);
  const [name, setName] = useState(saved?.name ?? '');
  const [parentId, setParentId] = useState(saved ? saved.parentId : parentParam);
  const [tried, setTried] = useState(false);
  const clean = name.trim();
  const taken = data.folders.some((f) => f.id !== saved?.id && f.parentId === parentId && f.name.toLowerCase() === clean.toLowerCase());
  const inside = saved ? withInside(data.folders, saved.id) : new Set<string>();
  const count = kept(data).filter((f) => f.folderId && inside.has(f.folderId)).length;

  const save = () => {
    setTried(true);
    if (!clean || taken) return;
    saveFolder({ id: saved?.id ?? newId(), name: clean, parentId });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && (
            <DeleteButton
              onDelete={() => {
                removeFolder(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save folder" onPress={save} />
        </>
      }
    >
      <Field label="Folder name">
        <Input value={name} onChangeText={setName} placeholder="Bills, Certificates" accessibilityLabel="Folder name" autoFocus={!saved} />
      </Field>
      {tried && !clean && <Notice tone="danger" text="Give the folder a name to save it." />}
      {taken && !!clean && <Notice tone="danger" text="There is already a folder with this name here." />}
      <FolderField label="Inside" value={parentId} onChange={setParentId} moving={saved?.id} />
      {saved && (
        <Text style={type.small}>
          Deleting this folder {inside.size > 1 ? 'also deletes the folders inside it and ' : ''}
          {count ? `moves ${count === 1 ? 'its file' : `its ${count} files`} to the bin.` : 'removes no files.'}
        </Text>
      )}
    </FormScreen>
  );
}
