import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Text } from 'react-native';
import { AttachField } from '../components/files';
import { Divider, openTask, TaskRow } from '../components/rows';
import { Button, Card, Choice, DateField, DeleteButton, Field, FormScreen, Input, Notice } from '../components/ui';
import { newId, Project, sortTasks, STATUSES } from '../lib/model';
import { useStore } from '../store';
import { color, type } from '../theme';

export default function ProjectForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, saveProject, removeProject } = useStore();
  const saved = data.projects.find((p) => p.id === id);
  const [p, setP] = useState<Project>(() => saved ?? { id: newId(), name: '', status: 'Planned', notes: '' });
  const [tried, setTried] = useState(false);
  const set = (x: Partial<Project>) => setP((y) => ({ ...y, ...x }));
  const badDates = !!p.start && !!p.due && p.due < p.start;
  const tasks = sortTasks(data.tasks.filter((t) => t.projectId === p.id));

  const save = () => {
    setTried(true);
    if (!p.name.trim() || badDates) return;
    saveProject({ ...p, name: p.name.trim(), notes: p.notes.trim() });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && (
            <DeleteButton
              onDelete={() => {
                removeProject(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save project" onPress={save} />
        </>
      }
    >
      <Field label="Project">
        <Input value={p.name} onChangeText={(name) => set({ name })} placeholder="Project name" accessibilityLabel="Project name" autoFocus={!saved} />
      </Field>
      {tried && !p.name.trim() && <Notice tone="danger" text="Give the project a name to save it." />}
      <Choice label="Status" options={STATUSES} value={p.status} onChange={(status) => set({ status })} />
      <DateField label="Start date" value={p.start} onChange={(start) => set({ start })} />
      <DateField label="Due date" value={p.due} onChange={(due) => set({ due })} />
      {badDates && <Notice tone="danger" text="The due date must be on or after the start date." />}
      <Field label="Tasks">
        {tasks.length > 0 && (
          <Card pad={false}>
            {tasks.map((t, i) => (
              <Fragment key={t.id}>
                {i > 0 && <Divider />}
                <TaskRow task={t} />
              </Fragment>
            ))}
          </Card>
        )}
        {saved ? (
          <Button kind="quiet" icon="add" label="Add task" onPress={() => openTask('new', { projectId: p.id })} />
        ) : (
          <Text style={[type.body, { color: color.muted }]}>Save the project first, then open it to add tasks.</Text>
        )}
      </Field>
      <AttachField value={p.fileIds} onChange={(fileIds) => set({ fileIds })} />
      <Field label="Notes">
        <Input multiline value={p.notes} onChangeText={(notes) => set({ notes })} accessibilityLabel="Notes" />
      </Field>
      {saved && <Text style={type.small}>Deleting a project keeps its tasks in your to-do list.</Text>}
    </FormScreen>
  );
}
