import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { SubjectField } from '../components/fields';
import { Button, DateField, DeleteButton, Field, FormScreen, Input, Notice } from '../components/ui';
import { parseAmount } from '../lib/fitness';
import { timerMinutes } from '../lib/learning';
import { newId } from '../lib/model';
import { useStore } from '../store';
import { type } from '../theme';

/** Study time typed in, edited, or (timer=1) taken over from the finished timer. */
export default function StudyForm() {
  const { id, timer: fromTimer } = useLocalSearchParams<{ id?: string; timer?: string }>();
  const { data, today, saveLog, removeLog, setTimer, toggle } = useStore();
  const saved = data.studyLogs.find((l) => l.id === id);
  const [timer] = useState(fromTimer ? data.timer : undefined);
  const open = data.subjects.filter((x) => !x.finished);
  const [subjectId, setSubjectId] = useState(saved?.subjectId ?? timer?.subjectId ?? (open.length === 1 ? open[0].id : undefined));
  const [minutes, setMinutes] = useState(() => (saved ? String(saved.minutes) : timer ? String(timerMinutes(timer, Date.now())) : ''));
  const [date, setDate] = useState(saved?.date ?? today);
  const [tried, setTried] = useState(false);
  const time = parseAmount(minutes, 1440, false);
  const future = date > today;
  const session = data.tasks.find((t) => t.id === timer?.taskId && !t.doneOn);

  const save = () => {
    setTried(true);
    if (!subjectId || !time || future) return;
    saveLog({ id: saved?.id ?? newId(), subjectId, minutes: time, date });
    if (timer) setTimer(undefined);
    if (session) toggle(session.id);
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {(saved || timer) && (
            <DeleteButton
              label={timer ? 'Discard' : undefined}
              onDelete={() => {
                if (timer) setTimer(undefined);
                else if (saved) removeLog(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save time" onPress={save} />
        </>
      }
    >
      <SubjectField value={subjectId} onChange={setSubjectId} />
      {tried && !subjectId && <Notice tone="danger" text="Choose a subject to save the time." />}
      <Field label="Minutes studied">
        <Input value={minutes} onChangeText={setMinutes} keyboardType="number-pad" placeholder="45" accessibilityLabel="Minutes studied" />
      </Field>
      {tried && !time && <Notice tone="danger" text="Enter whole minutes, such as 45." />}
      <DateField required label="Date" value={date} onChange={(v) => v && setDate(v)} />
      {future && <Notice tone="danger" text="Choose today or an earlier date. To plan ahead, add a study session." />}
      {session && <Text style={type.small}>Saving also ticks off “{session.name}”.</Text>}
    </FormScreen>
  );
}
