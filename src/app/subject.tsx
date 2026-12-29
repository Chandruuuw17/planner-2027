import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { AttachField } from '../components/files';
import { Divider, openTask, TaskRow } from '../components/rows';
import { Button, Card, Choice, DateField, DeleteButton, Field, FormScreen, IconButton, Input, Notice } from '../components/ui';
import { formatMinutes, parseAmount } from '../lib/fitness';
import { cleanUrl, linkLabel, subjectMinutes } from '../lib/learning';
import { newId, sortTasks, Subject } from '../lib/model';
import { useStore } from '../store';
import { color, space, type } from '../theme';

export default function SubjectForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, saveSubject, removeSubject } = useStore();
  const saved = data.subjects.find((x) => x.id === id);
  const [x, setX] = useState<Subject>(() => saved ?? { id: newId(), name: '', finished: false, links: [] });
  const [hours, setHours] = useState(saved?.hours ? String(saved.hours) : '');
  const [link, setLink] = useState('');
  const [badLink, setBadLink] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (p: Partial<Subject>) => setX((y) => ({ ...y, ...p }));
  const total = parseAmount(hours, 5000);
  const badHours = !!hours.trim() && !total;
  const sessions = sortTasks(data.tasks.filter((t) => t.subjectId === x.id && !t.doneOn));
  const timing = data.timer?.subjectId === x.id;

  /** The links with the typed one added, or undefined when it is not a web address. */
  const withTyped = () => {
    if (!link.trim()) return x.links;
    const url = cleanUrl(link);
    setBadLink(!url);
    return url ? [...x.links, { id: newId(), url }] : undefined;
  };
  const addLink = () => {
    const links = withTyped();
    if (!links) return;
    set({ links });
    setLink('');
  };

  const save = () => {
    setTried(true);
    const links = withTyped();
    if (!x.name.trim() || badHours || !links) return;
    saveSubject({ ...x, name: x.name.trim(), hours: total, links });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && !timing && (
            <DeleteButton
              onDelete={() => {
                removeSubject(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save subject" onPress={save} />
        </>
      }
    >
      <Field label="Subject or course">
        <Input value={x.name} onChangeText={(name) => set({ name })} placeholder="Spanish, Python course" accessibilityLabel="Subject name" autoFocus={!saved} />
      </Field>
      {tried && !x.name.trim() && <Notice tone="danger" text="Give the subject a name to save it." />}
      {saved && <Choice label="Status" options={['Studying', 'Finished']} value={x.finished ? 'Finished' : 'Studying'} onChange={(v) => set({ finished: v === 'Finished' })} />}
      <DateField label="Target finish date" value={x.due} onChange={(due) => set({ due })} />
      <Field label="Total hours planned (optional)">
        <Input value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="40" accessibilityLabel="Total hours planned" />
        <Text style={type.small}>{saved ? `${formatMinutes(subjectMinutes(data, x.id))} studied so far. ` : ''}Progress is measured against these hours.</Text>
      </Field>
      {tried && badHours && <Notice tone="danger" text="Enter hours up to 5000, such as 40, or leave it empty." />}
      <Field label="Study sessions">
        {sessions.length > 0 && (
          <Card pad={false}>
            {sessions.map((t, i) => (
              <Fragment key={t.id}>
                {i > 0 && <Divider />}
                <TaskRow task={t} />
              </Fragment>
            ))}
          </Card>
        )}
        {saved ? (
          <Button kind="quiet" icon="add" label="Add session" onPress={() => openTask('new', { group: 'Learning', subjectId: x.id })} />
        ) : (
          <Text style={[type.body, { color: color.muted }]}>Save the subject first, then open it to add sessions.</Text>
        )}
      </Field>
      <AttachField value={x.fileIds} onChange={(fileIds) => set({ fileIds })} />
      <Field label="Web links">
        {x.links.map((l) => (
          <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text accessibilityRole="link" numberOfLines={1} onPress={() => Linking.openURL(l.url)} style={[type.strong, { flex: 1, color: color.brand, paddingVertical: space.md }]}>
              {linkLabel(l.url)}
            </Text>
            <IconButton name="close" label={`Remove ${linkLabel(l.url)}`} tint={color.muted} onPress={() => set({ links: x.links.filter((y) => y.id !== l.id) })} />
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Input value={link} onChangeText={setLink} placeholder="example.com/lesson" accessibilityLabel="New web link" autoCapitalize="none" autoCorrect={false} keyboardType="url" onSubmitEditing={addLink} submitBehavior="submit" style={{ flex: 1 }} />
          <IconButton name="add-circle" label="Add link" onPress={addLink} />
        </View>
        {badLink && <Notice tone="danger" text="That is not a web address. Try one like example.com/lesson." />}
      </Field>
      {saved && (
        <Text style={type.small}>
          {timing ? 'Finish the running timer before deleting this subject.' : 'Deleting a subject keeps its sessions in your to-do list and its time in your totals.'}
        </Text>
      )}
    </FormScreen>
  );
}
