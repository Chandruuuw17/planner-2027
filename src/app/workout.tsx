import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Choice, DateField, DeleteButton, Field, FormScreen, Input, Notice } from '../components/ui';
import { parseAmount } from '../lib/fitness';
import { newId, WORKOUTS, WorkoutType } from '../lib/model';
import { useStore } from '../store';

export default function WorkoutForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, today, saveWorkout, removeWorkout } = useStore();
  const saved = data.workouts.find((w) => w.id === id);
  const [kind, setKind] = useState<WorkoutType>(saved?.type ?? 'Gym');
  const [minutes, setMinutes] = useState(saved ? String(saved.minutes) : '');
  const [date, setDate] = useState(saved?.date ?? today);
  const [notes, setNotes] = useState(saved?.notes ?? '');
  const [tried, setTried] = useState(false);
  const time = parseAmount(minutes, 1440, false);
  const future = date > today;

  const save = () => {
    setTried(true);
    if (!time || future) return;
    saveWorkout({ id: saved?.id ?? newId(), type: kind, minutes: time, date, notes: notes.trim() });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && (
            <DeleteButton
              onDelete={() => {
                removeWorkout(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save workout" onPress={save} />
        </>
      }
    >
      <Choice label="Type" options={WORKOUTS} value={kind} onChange={setKind} />
      <Field label="Length in minutes">
        <Input value={minutes} onChangeText={setMinutes} keyboardType="number-pad" placeholder="45" accessibilityLabel="Length in minutes" />
      </Field>
      {tried && !time && <Notice tone="danger" text="Enter whole minutes, such as 45." />}
      <DateField required label="Date" value={date} onChange={(v) => v && setDate(v)} />
      {future && <Notice tone="danger" text="Choose today or an earlier date. To plan a workout, add a Fitness task." />}
      <Field label="Notes">
        <Input multiline value={notes} onChangeText={setNotes} accessibilityLabel="Notes" />
      </Field>
    </FormScreen>
  );
}
