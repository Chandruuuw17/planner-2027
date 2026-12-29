import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, DateField, DeleteButton, Field, FormScreen, Input, Notice } from '../components/ui';
import { parseAmount } from '../lib/fitness';
import { newId } from '../lib/model';
import { useStore } from '../store';

export default function WalkForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, today, saveWalk, removeWalk } = useStore();
  const saved = data.walks.find((w) => w.id === id);
  const [date, setDate] = useState(saved?.date ?? today);
  const [km, setKm] = useState(saved ? String(saved.km) : '');
  const [minutes, setMinutes] = useState(saved?.minutes ? String(saved.minutes) : '');
  const [tried, setTried] = useState(false);

  const distance = parseAmount(km, 200);
  const time = parseAmount(minutes, 1440, false);
  const badTime = !!minutes.trim() && !time;
  const future = date > today;

  const save = () => {
    setTried(true);
    if (!distance || badTime || future) return;
    saveWalk({ id: saved?.id ?? newId(), date, km: distance, minutes: time });
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          {saved && (
            <DeleteButton
              onDelete={() => {
                removeWalk(saved.id);
                router.back();
              }}
            />
          )}
          <Button grow label="Save walk" onPress={save} />
        </>
      }
    >
      <Field label="Distance in km">
        <Input value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="3.5" accessibilityLabel="Distance in km" autoFocus={!saved} />
      </Field>
      {tried && !distance && <Notice tone="danger" text="Enter a distance up to 200 km, such as 3.5." />}
      <Field label="Time taken in minutes (optional)">
        <Input value={minutes} onChangeText={setMinutes} keyboardType="number-pad" placeholder="45" accessibilityLabel="Time taken in minutes" />
      </Field>
      {tried && badTime && <Notice tone="danger" text="Enter whole minutes, such as 45, or leave it empty." />}
      <DateField required label="Date" value={date} onChange={(v) => v && setDate(v)} />
      {future && <Notice tone="danger" text="Choose today or an earlier date." />}
    </FormScreen>
  );
}
