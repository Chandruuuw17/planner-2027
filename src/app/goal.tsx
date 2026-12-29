import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Field, FormScreen, Input, Notice } from '../components/ui';
import { parseAmount } from '../lib/fitness';
import { useStore } from '../store';

const KINDS = {
  walk: { title: 'Daily walking goal', label: 'Km per day', max: 100, example: '5', error: 'Enter a distance up to 100 km, such as 5.' },
  study: { title: 'Weekly study target', label: 'Hours per week', max: 100, example: '6', error: 'Enter hours up to 100, such as 6 or 7.5.' },
};

export default function GoalForm() {
  const { kind = 'walk' } = useLocalSearchParams<{ kind?: keyof typeof KINDS }>();
  const { data, setWalkGoal, setStudyGoal } = useStore();
  const k = KINDS[kind];
  const current = kind === 'walk' ? data.walkGoal : data.studyGoal;
  const [text, setText] = useState(current ? String(current) : '');
  const [tried, setTried] = useState(false);
  const goal = parseAmount(text, k.max);
  const close = (value?: number) => {
    (kind === 'walk' ? setWalkGoal : setStudyGoal)(value);
    router.back();
  };
  return (
    <>
      <Stack.Screen options={{ title: k.title }} />
      <FormScreen
        footer={
          <>
            {current !== undefined && <Button kind="danger" label="Remove goal" onPress={() => close(undefined)} />}
            <Button grow label="Save goal" onPress={() => (goal ? close(goal) : setTried(true))} />
          </>
        }
      >
        <Field label={k.label}>
          <Input value={text} onChangeText={setText} keyboardType="decimal-pad" placeholder={k.example} accessibilityLabel={k.label} autoFocus />
        </Field>
        {tried && !goal && <Notice tone="danger" text={k.error} />}
      </FormScreen>
    </>
  );
}
