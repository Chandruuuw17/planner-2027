import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AttachField } from '../components/files';
import { ProjectField, ReminderField, SubjectField } from '../components/fields';
import { Button, Choice, DateField, DeleteButton, Field, FormScreen, IconButton, Input, Notice, TimeField } from '../components/ui';
import { parseKey } from '../lib/dates';
import { parseAmount } from '../lib/fitness';
import { Group, GROUPS, newId, PRIORITIES, REPEATS, Task } from '../lib/model';
import { useStore } from '../store';
import { color, space } from '../theme';

export default function TaskForm() {
  const { id, projectId, group, subjectId } = useLocalSearchParams<{ id?: string; projectId?: string; group?: Group; subjectId?: string }>();
  const { data, today, saveTask, removeTask } = useStore();
  const saved = data.tasks.find((t) => t.id === id);
  const subject = data.subjects.find((x) => x.id === subjectId);
  const [t, setT] = useState<Task>(
    () => saved ?? { id: newId(), name: subject ? `Study ${subject.name}` : '', subjectId, group: projectId ? 'Projects' : (group ?? 'Personal'), projectId, priority: 'Normal', repeat: 'Never', subtasks: [] },
  );
  const [step, setStep] = useState('');
  const [length, setLength] = useState(saved?.minutes ? String(saved.minutes) : '');
  const [error, setError] = useState(false);
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }));

  const learning = t.group === 'Learning';
  const minutes = learning ? parseAmount(length, 1440, false) : undefined;
  const badLength = learning && !!length.trim() && !minutes;

  const addStep = () => {
    if (!step.trim()) return;
    set({ subtasks: [...t.subtasks, { id: newId(), name: step.trim(), done: false }] });
    setStep('');
  };

  const save = () => {
    if (!t.name.trim() || badLength) return setError(true);
    const subtasks = [...t.subtasks, ...(step.trim() ? [{ id: newId(), name: step, done: false }] : [])]
      .map((x) => ({ ...x, name: x.name.trim() }))
      .filter((x) => x.name);
    // A repeating task needs a first date to repeat from.
    const due = t.due ?? (t.repeat === 'Never' ? undefined : today);
    saveTask({
      ...t,
      name: t.name.trim(),
      subtasks,
      minutes,
      due,
      time: due ? t.time : undefined,
      reminder: due ? t.reminder : undefined,
      repeatDay: !due ? undefined : due === saved?.due ? t.repeatDay : parseKey(due).d,
    });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && (
            <DeleteButton
              onDelete={() => {
                removeTask(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save task" onPress={save} />
        </>
      }
    >
      <Field label="Task">
        <Input value={t.name} onChangeText={(name) => set({ name })} placeholder="What needs doing?" accessibilityLabel="Task name" autoFocus={!saved} />
      </Field>
      {error && !t.name.trim() && <Notice tone="danger" text="Give the task a name to save it." />}
      <Choice label="Group" options={GROUPS} value={t.group} onChange={(group) => set({ group, projectId: group === 'Projects' ? t.projectId : undefined, subjectId: group === 'Learning' ? t.subjectId : undefined })} />
      {t.group === 'Projects' && <ProjectField value={t.projectId} onChange={(p) => set({ projectId: p })} />}
      {learning && <SubjectField optional value={t.subjectId} onChange={(v) => set({ subjectId: v })} />}
      {learning && (
        <Field label="Planned minutes (optional)">
          <Input value={length} onChangeText={setLength} keyboardType="number-pad" placeholder="45" accessibilityLabel="Planned minutes" />
        </Field>
      )}
      {error && badLength && <Notice tone="danger" text="Enter whole minutes, such as 45, or leave it empty." />}
      <DateField label="Due date" value={t.due} onChange={(due) => set({ due })} />
      {t.due && <TimeField label="Time" value={t.time} onChange={(time) => set({ time })} />}
      {t.due && <ReminderField value={t.reminder} onChange={(reminder) => set({ reminder })} note={t.time ? undefined : 'from 9:00 am'} />}
      <Choice label="Priority" options={PRIORITIES} value={t.priority} onChange={(priority) => set({ priority })} />
      <Choice label="Repeat" options={REPEATS} value={t.repeat} onChange={(repeat) => set({ repeat })} />
      <AttachField value={t.fileIds} onChange={(fileIds) => set({ fileIds })} />
      <Field label="Steps">
        {t.subtasks.map((x) => {
          const change = (p: Partial<typeof x>) => set({ subtasks: t.subtasks.map((y) => (y.id === x.id ? { ...y, ...p } : y)) });
          return (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconButton name={x.done ? 'checkbox' : 'square-outline'} label={x.done ? `Reopen ${x.name}` : `Finish ${x.name}`} onPress={() => change({ done: !x.done })} />
              <Input value={x.name} onChangeText={(name) => change({ name })} style={{ flex: 1 }} accessibilityLabel="Step name" />
              <IconButton name="close" label={`Remove ${x.name}`} tint={color.muted} onPress={() => set({ subtasks: t.subtasks.filter((y) => y.id !== x.id) })} />
            </View>
          );
        })}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Input value={step} onChangeText={setStep} placeholder="Add a step" accessibilityLabel="New step" onSubmitEditing={addStep} submitBehavior="submit" style={{ flex: 1 }} />
          <IconButton name="add-circle" label="Add step" onPress={addStep} />
        </View>
      </Field>
    </FormScreen>
  );
}
