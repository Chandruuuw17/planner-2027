import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { Divider, openTask, Row, TaskRow } from '../../components/rows';
import { Button, Card, Empty, Notice, Progress, Screen, Segmented } from '../../components/ui';
import { relativeDate } from '../../lib/dates';
import { formatKm, formatMinutes, goalText, HEALTH_DAYS, kmOn, walkDays } from '../../lib/fitness';
import { health, HealthResult } from '../../lib/health';
import { sortTasks } from '../../lib/model';
import { useStore } from '../../store';
import { color, space, type } from '../../theme';

const PARTS = ['Walking', 'Workouts', 'Tasks'] as const;
type Part = (typeof PARTS)[number];
const ADD: Record<Part, { label: string; open: () => void }> = {
  Walking: { label: 'Walk', open: () => router.push({ pathname: '/walk', params: { id: 'new' } }) },
  Workouts: { label: 'Workout', open: () => router.push({ pathname: '/workout', params: { id: 'new' } }) },
  Tasks: { label: 'Task', open: () => openTask('new', { group: 'Fitness' }) },
};

export default function Fitness() {
  const [part, setPart] = useState<Part>('Walking');
  return (
    <Screen
      title="Fitness"
      action={<Button icon="add" label={ADD[part].label} onPress={ADD[part].open} />}
      top={<Segmented options={PARTS} value={part} onChange={setPart} />}
    >
      {part === 'Walking' && <Walking />}
      {part === 'Workouts' && <Workouts />}
      {part === 'Tasks' && <Tasks />}
    </Screen>
  );
}

function Walking() {
  const { data, today } = useStore();
  const km = kmOn(data, today);
  const goal = data.walkGoal;
  const days = walkDays(data, today, HEALTH_DAYS);
  return (
    <>
      <Card>
        <View style={{ gap: space.md }}>
          <Text style={type.label}>Today</Text>
          <Text style={{ fontSize: 44, fontWeight: '700', color: color.ink }}>
            {formatKm(km)} <Text style={{ fontSize: 20, color: color.muted }}>{goal ? `of ${formatKm(goal)} km` : 'km'}</Text>
          </Text>
          {goal !== undefined && (
            <>
              <Progress ratio={Math.min(1, km / goal)} label={`${formatKm(km)} of ${formatKm(goal)} km`} />
              <Text style={[type.body, km >= goal && { color: color.brand, fontWeight: '700' }]}>{goalText(km, goal)}</Text>
            </>
          )}
          <Button kind="quiet" label={goal ? 'Change goal' : 'Set a daily goal'} onPress={() => router.push('/goal')} />
        </View>
      </Card>
      <HealthCard />
      <View style={{ gap: space.sm }}>
        <Text style={type.heading}>Last {HEALTH_DAYS} days</Text>
        {!days.length && <Text style={[type.body, { color: color.muted }]}>No distance yet</Text>}
        {days.map((d) => (
          <Card key={d.date} pad={false}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: space.lg }}>
              <Text style={type.strong}>{relativeDate(d.date, today)}</Text>
              <Text style={[type.strong, { color: color.brand }]}>{formatKm(d.km)} km</Text>
            </View>
            {d.phoneKm > 0 && d.walks.length > 0 && (
              <>
                <Divider />
                <Row title={`Recorded by ${health.name}`} value={`${formatKm(d.phoneKm)} km`} />
              </>
            )}
            {d.walks.map((w) => (
              <Fragment key={w.id}>
                <Divider />
                <Row
                  title={w.minutes ? `Added walk, ${formatMinutes(w.minutes)}` : 'Added walk'}
                  value={`${formatKm(w.km)} km`}
                  onPress={() => router.push({ pathname: '/walk', params: { id: w.id } })}
                />
              </Fragment>
            ))}
          </Card>
        ))}
      </View>
    </>
  );
}

const PROBLEM: Record<Exclude<HealthResult, 'connected'>, string> = {
  refused: 'Access was not given. You can allow it in Health Connect, or keep adding walks by hand.',
  missing: 'This phone does not have an up-to-date health service. On Android, install or update Health Connect from the Play Store.',
  failed: 'The health service did not answer. Please try again.',
};

function HealthCard() {
  const { data, healthFailed, connectHealth, disconnectHealth } = useStore();
  const [problem, setProblem] = useState<keyof typeof PROBLEM>();
  if (!health.supported)
    return <Notice text="This preview cannot read distance from the phone. Add walks by hand here; automatic distance works in the installed app." />;
  if (!data.healthOn)
    return (
      <Card>
        <View style={{ gap: space.md }}>
          <Text style={type.heading}>Count walks automatically</Text>
          <Text style={[type.body, { color: color.muted }]}>Read your daily distance from {health.name}. It stays on this phone.</Text>
          {problem && <Notice text={PROBLEM[problem]} />}
          <Button
            label={`Connect ${health.name}`}
            onPress={async () => {
              const result = await connectHealth();
              setProblem(result === 'connected' ? undefined : result);
            }}
          />
        </View>
      </Card>
    );
  const none = !Object.keys(data.healthKm).length;
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <Text style={type.heading}>{health.name} is connected</Text>
        {healthFailed && <Notice text={`${health.name} could not be read. Check that this app still has access.`} />}
        {!healthFailed && none && (
          <Text style={[type.body, { color: color.muted }]}>
            {Platform.OS === 'ios'
              ? 'No distance found yet. If you have walked, open the Health app, tap your picture, then Apps, and allow Planner 2027 to read distance.'
              : 'No distance found yet. Another app, such as Google Fit or Samsung Health, must save your distance to Health Connect.'}
          </Text>
        )}
        {!healthFailed && !none && <Text style={[type.body, { color: color.muted }]}>Only add walks your phone did not record, so they are not counted twice.</Text>}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {(healthFailed || none) && (
            <Button
              grow
              kind="quiet"
              label={Platform.OS === 'ios' ? 'Open Health' : 'Check access'}
              onPress={() => (Platform.OS === 'ios' ? Linking.openURL('x-apple-health://') : connectHealth())}
            />
          )}
          <Button grow kind="quiet" label="Disconnect" onPress={disconnectHealth} />
        </View>
      </View>
    </Card>
  );
}

function Workouts() {
  const { data, today } = useStore();
  if (!data.workouts.length) return <Empty icon="barbell-outline" title="No workouts yet" text="Log a workout with its type and length to build your history." />;
  const list = [...data.workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return (
    <Card pad={false}>
      {list.map((w, i) => (
        <Fragment key={w.id}>
          {i > 0 && <Divider />}
          <Row
            title={w.type}
            detail={[relativeDate(w.date, today), w.notes].filter(Boolean).join('  ·  ')}
            value={formatMinutes(w.minutes)}
            onPress={() => router.push({ pathname: '/workout', params: { id: w.id } })}
          />
        </Fragment>
      ))}
    </Card>
  );
}

function Tasks() {
  const { data, today } = useStore();
  const list = sortTasks(data.tasks.filter((t) => t.group === 'Fitness' && (!t.doneOn || t.doneOn === today)));
  if (!list.length) return <Empty icon="checkmark-done-outline" title="No fitness tasks" text="Add a task such as a daily walk and set it to repeat. It also shows under Fitness in your to-do list." />;
  return (
    <Card pad={false}>
      {list.map((t, i) => (
        <Fragment key={t.id}>
          {i > 0 && <Divider />}
          <TaskRow task={t} />
        </Fragment>
      ))}
    </Card>
  );
}
