import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ProjectField, ReminderField } from '../components/fields';
import { Button, DateField, DeleteButton, Field, FormScreen, Input, Notice, TimeField } from '../components/ui';
import { formatTime, fromMinutes, toMinutes } from '../lib/dates';
import { durationMinutes, Entry, findOverlaps, newId } from '../lib/model';
import { useStore } from '../store';

const LAST = 23 * 60 + 55;

export default function EntryForm() {
  const { id, date, start = '09:00' } = useLocalSearchParams<{ id?: string; date?: string; start?: string }>();
  const { data, today, saveEntry, removeEntry } = useStore();
  const saved = data.entries.find((e) => e.id === id);
  const [e, setE] = useState<Entry>(
    () => saved ?? { id: newId(), title: '', date: date ?? today, start, end: fromMinutes(Math.min(toMinutes(start) + 60, LAST)), notes: '' },
  );
  const [tried, setTried] = useState(false);
  const set = (p: Partial<Entry>) => setE((x) => ({ ...x, ...p }));

  const badTime = e.end <= e.start;
  const clashes = badTime ? [] : findOverlaps(data.entries, e);

  // Moving the start keeps the length.
  const setStart = (v?: string) => v && set({ start: v, end: fromMinutes(Math.min(toMinutes(v) + Math.max(durationMinutes(e), 5), LAST)) });

  const save = () => {
    setTried(true);
    if (!e.title.trim() || badTime) return;
    saveEntry({ ...e, title: e.title.trim(), notes: e.notes.trim() });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && (
            <DeleteButton
              onDelete={() => {
                removeEntry(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label={clashes.length ? 'Save anyway' : 'Save entry'} onPress={save} />
        </>
      }
    >
      {clashes.length > 0 && (
        <Notice text={`Overlaps with ${clashes.map((c) => `${c.title} (${formatTime(c.start)} to ${formatTime(c.end)})`).join(', ')}. Change the time, or save anyway.`} />
      )}
      <Field label="Title">
        <Input value={e.title} onChangeText={(title) => set({ title })} placeholder="Meeting, shift, appointment" accessibilityLabel="Entry title" autoFocus={!saved} />
      </Field>
      {tried && !e.title.trim() && <Notice tone="danger" text="Give the entry a title to save it." />}
      <DateField required label="Date" value={e.date} onChange={(v) => v && set({ date: v })} />
      <TimeField required label="Starts" value={e.start} onChange={setStart} />
      <TimeField required label="Ends" value={e.end} onChange={(v) => v && set({ end: v })} />
      {badTime && <Notice tone="danger" text="The end time must be after the start time." />}
      <ReminderField value={e.reminder} onChange={(reminder) => set({ reminder })} />
      <ProjectField value={e.projectId} onChange={(projectId) => set({ projectId })} />
      <Field label="Notes">
        <Input multiline value={e.notes} onChangeText={(notes) => set({ notes })} accessibilityLabel="Notes" />
      </Field>
    </FormScreen>
  );
}
