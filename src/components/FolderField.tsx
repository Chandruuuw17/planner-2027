import { useState } from 'react';
import { ScrollView } from 'react-native';
import { pathLabel, withInside } from '../lib/files';
import { useStore } from '../store';
import { Row } from './rows';
import { Card, Field } from './ui';

/** Chooses a folder. `moving` is a folder that cannot go inside itself. */
export function FolderField({ label, value, onChange, moving }: { label: string; value?: string; onChange: (id?: string) => void; moving?: string }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const blocked = moving ? withInside(data.folders, moving) : new Set<string>();
  const options = [undefined, ...data.folders.filter((f) => !blocked.has(f.id)).map((f) => f.id)]
    .map((id) => ({ id, name: pathLabel(data.folders, id) }))
    .sort((a, b) => (a.id ? (b.id ? a.name.localeCompare(b.name) : 1) : -1));
  return (
    <Field label={label}>
      <Card pad={false}>
        <Row title={pathLabel(data.folders, value)} value={open ? '' : 'Change'} onPress={() => setOpen(!open)} />
      </Card>
      {open && (
        <Card pad={false}>
          <ScrollView style={{ maxHeight: 300 }} nestedScrollEnabled>
            {options.map((o) => (
              <Row
                key={o.id ?? 'top'}
                title={o.name}
                value={o.id === value ? 'Here' : ''}
                onPress={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
              />
            ))}
          </ScrollView>
        </Card>
      )}
    </Field>
  );
}
