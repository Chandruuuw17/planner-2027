import { useState } from 'react';
import { Platform, View } from 'react-native';
import { requestReminders } from '../lib/reminders';
import { useStore } from '../store';
import { space } from '../theme';
import { Chip, Field, Notice } from './ui';

const REMINDERS: [string, number | undefined][] = [['None', undefined], ['At the time', 0], ['10 min before', 10], ['1 hour before', 60], ['1 day before', 1440]];

export function ReminderField({ value, onChange, note }: { value?: number; onChange: (v?: number) => void; note?: string }) {
  const [refused, setRefused] = useState(false);
  return (
    <Field label={note ? `Reminder (${note})` : 'Reminder'}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {REMINDERS.map(([label, v]) => (
          <Chip
            key={label}
            label={label}
            on={v === value}
            onPress={async () => {
              onChange(v);
              if (v !== undefined) setRefused(!(await requestReminders()));
            }}
          />
        ))}
      </View>
      {refused && (
        <Notice text={Platform.OS === 'web' ? 'Reminders only work in the phone app.' : 'Notifications are off for this app, so this will only show inside it. You can turn them on in your phone settings.'} />
      )}
    </Field>
  );
}

export function SubjectField({ value, onChange, optional }: { value?: string; onChange: (v?: string) => void; optional?: boolean }) {
  const { data } = useStore();
  const list = data.subjects.filter((x) => !x.finished || x.id === value);
  if (!list.length) return null;
  return (
    <Field label="Subject">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {optional && <Chip label="None" on={!value} onPress={() => onChange(undefined)} />}
        {list.map((x) => (
          <Chip key={x.id} label={x.name} on={x.id === value} onPress={() => onChange(x.id)} />
        ))}
      </View>
    </Field>
  );
}

export function ProjectField({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data } = useStore();
  const list = data.projects.filter((p) => p.status !== 'Finished' || p.id === value);
  if (!list.length) return null;
  return (
    <Field label="Project">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip label="None" on={!value} onPress={() => onChange(undefined)} />
        {list.map((p) => (
          <Chip key={p.id} label={p.name} on={p.id === value} onPress={() => onChange(p.id)} />
        ))}
      </View>
    </Field>
  );
}
