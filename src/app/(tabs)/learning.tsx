import { router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SubjectField } from '../../components/fields';
import { Divider, openTask, Row, TaskRow } from '../../components/rows';
import { Button, Card, Empty, Progress, Screen, Segmented } from '../../components/ui';
import { addDays, relativeDate } from '../../lib/dates';
import { formatMinutes } from '../../lib/fitness';
import { elapsedMs, formatClock, LOG_DAYS, pauseTimer, resumeTimer, subjectMinutes, weekMinutes } from '../../lib/learning';
import { sortTasks, StudyTimer, Subject } from '../../lib/model';
import { useStore } from '../../store';
import { color, space, type } from '../../theme';

const PARTS = ['Study', 'Subjects', 'Sessions'] as const;
type Part = (typeof PARTS)[number];
const addSubject = () => router.push({ pathname: '/subject', params: { id: 'new' } });
const ADD: Record<Part, { label: string; open: () => void }> = {
  Study: { label: 'Time', open: () => router.push({ pathname: '/study', params: { id: 'new' } }) },
  Subjects: { label: 'Subject', open: addSubject },
  Sessions: { label: 'Session', open: () => openTask('new', { group: 'Learning' }) },
};

export default function Learning() {
  const { data } = useStore();
  const [part, setPart] = useState<Part>('Study');
  // Time always belongs to a subject, so the first thing to add is one.
  const add = part === 'Study' && !data.subjects.some((x) => !x.finished) ? ADD.Subjects : ADD[part];
  return (
    <Screen title="Learning Schedule" action={<Button icon="add" label={add.label} onPress={add.open} />} top={<Segmented options={PARTS} value={part} onChange={setPart} />}>
      {part === 'Study' && <Study />}
      {part === 'Subjects' && <Subjects />}
      {part === 'Sessions' && <Sessions onStart={() => setPart('Study')} />}
    </Screen>
  );
}

function Study() {
  const { data, today } = useStore();
  const done = weekMinutes(data, today);
  const goal = data.studyGoal && data.studyGoal * 60;
  const from = addDays(today, 1 - LOG_DAYS);
  const logs = data.studyLogs.filter((l) => l.date >= from).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return (
    <>
      {data.timer ? <RunningTimer timer={data.timer} /> : <StartTimer />}
      <Card>
        <View style={{ gap: space.md }}>
          <Text style={type.label}>This week</Text>
          <Text style={{ fontSize: 28, fontWeight: '700', color: color.ink }}>
            {formatMinutes(done)} {!!goal && <Text style={{ fontSize: 18, color: color.muted }}>of {formatMinutes(goal)}</Text>}
          </Text>
          {!!goal && (
            <>
              <Progress ratio={Math.min(1, done / goal)} label={`${formatMinutes(done)} of ${formatMinutes(goal)}`} />
              <Text style={[type.body, done >= goal && { color: color.brand, fontWeight: '700' }]}>{done >= goal ? 'Target reached' : `${formatMinutes(goal - done)} to go`}</Text>
            </>
          )}
          <Button kind="quiet" label={goal ? 'Change target' : 'Set a weekly target'} onPress={() => router.push({ pathname: '/goal', params: { kind: 'study' } })} />
        </View>
      </Card>
      {logs.length > 0 && (
        <View style={{ gap: space.sm }}>
          <Text style={type.heading}>Last {LOG_DAYS} days</Text>
          <Card pad={false}>
            {logs.map((l, i) => (
              <Fragment key={l.id}>
                {i > 0 && <Divider />}
                <Row
                  title={data.subjects.find((x) => x.id === l.subjectId)?.name ?? 'Deleted subject'}
                  detail={relativeDate(l.date, today)}
                  value={formatMinutes(l.minutes)}
                  onPress={() => router.push({ pathname: '/study', params: { id: l.id } })}
                />
              </Fragment>
            ))}
          </Card>
        </View>
      )}
    </>
  );
}

function StartTimer() {
  const { data, setTimer } = useStore();
  const open = data.subjects.filter((x) => !x.finished);
  const [picked, setPicked] = useState<string>();
  const subjectId = open.find((x) => x.id === picked)?.id ?? (open.length === 1 ? open[0].id : undefined);
  if (!open.length)
    return <Empty icon="book-outline" title="Add your first subject" text="Then plan sessions, time your study and track your hours." action={<Button label="Add subject" onPress={addSubject} />} />;
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <Text style={type.heading}>Study timer</Text>
        <SubjectField value={subjectId} onChange={setPicked} />
        {subjectId ? (
          <Button icon="play" label="Start timer" onPress={() => setTimer({ subjectId, savedMs: 0, runningSince: Date.now() })} />
        ) : (
          <Text style={[type.body, { color: color.muted }]}>Choose a subject to start.</Text>
        )}
      </View>
    </Card>
  );
}

function RunningTimer({ timer }: { timer: StudyTimer }) {
  const { data, setTimer } = useStore();
  const [now, setNow] = useState(Date.now);
  const running = !!timer.runningSince;
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [running]);
  const finish = () => {
    // Paused first, so the clock does not run on while the time is checked.
    setTimer(pauseTimer(timer, Date.now()));
    router.push({ pathname: '/study', params: { id: 'new', timer: '1' } });
  };
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <Text style={type.label}>{running ? 'Studying' : 'Paused'}</Text>
        <Text style={type.heading}>{data.subjects.find((x) => x.id === timer.subjectId)?.name}</Text>
        <Text accessibilityRole="timer" style={{ fontSize: 44, fontWeight: '700', color: running ? color.brand : color.muted, fontVariant: ['tabular-nums'] }}>
          {formatClock(elapsedMs(timer, now))}
        </Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button grow kind="quiet" icon={running ? 'pause' : 'play'} label={running ? 'Pause' : 'Resume'} onPress={() => setTimer(running ? pauseTimer(timer, Date.now()) : resumeTimer(timer, Date.now()))} />
          <Button grow icon="stop" label="Finish" onPress={finish} />
        </View>
      </View>
    </Card>
  );
}

function Subjects() {
  const { data } = useStore();
  if (!data.subjects.length) return <Empty icon="book-outline" title="No subjects yet" text="Add a subject or course with its target finish date and the hours you plan to study." />;
  return [false, true].map((finished) => {
    const list = data.subjects.filter((x) => x.finished === finished).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.name.localeCompare(b.name));
    if (!list.length) return null;
    return (
      <View key={String(finished)} style={{ gap: space.sm }}>
        <Text style={type.heading}>{finished ? 'Finished' : 'Studying'}</Text>
        <Card pad={false}>
          {list.map((x, i) => (
            <Fragment key={x.id}>
              {i > 0 && <Divider />}
              <SubjectRow subject={x} />
            </Fragment>
          ))}
        </Card>
      </View>
    );
  });
}

function SubjectRow({ subject: x }: { subject: Subject }) {
  const { data, today } = useStore();
  const minutes = subjectMinutes(data, x.id);
  const ratio = x.hours ? Math.min(1, minutes / 60 / x.hours) : undefined;
  const studied = x.hours ? `${formatMinutes(minutes)} of ${formatMinutes(Math.round(x.hours * 60))}` : `${formatMinutes(minutes)} studied`;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/subject', params: { id: x.id } })} style={{ padding: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
        <Text style={[type.strong, { flex: 1 }]}>{x.name}</Text>
        {ratio !== undefined && <Text style={[type.strong, { color: color.brand }]}>{Math.floor(ratio * 100)}%</Text>}
      </View>
      {ratio !== undefined && <Progress ratio={ratio} label={`${x.name}: ${studied}`} />}
      <Text style={type.small}>{[studied, x.due && `finish by ${relativeDate(x.due, today)}`].filter(Boolean).join('  ·  ')}</Text>
    </Pressable>
  );
}

function Sessions({ onStart }: { onStart: () => void }) {
  const { data, today, setTimer } = useStore();
  const list = sortTasks(data.tasks.filter((t) => t.group === 'Learning' && (!t.doneOn || t.doneOn === today)));
  if (!list.length)
    return <Empty icon="calendar-outline" title="No study sessions" text="Plan a session once or on repeat. It also shows on your calendar and under Learning in your to-do list." />;
  return (
    <>
      {!data.timer && <Text style={[type.body, { color: color.muted }]}>Start a session to time it. Ticking one off does not add study time.</Text>}
      <Card pad={false}>
        {list.map((t, i) => {
          const subjectId = t.subjectId;
          return (
            <Fragment key={t.id}>
              {i > 0 && <Divider />}
              <TaskRow task={t} />
              {subjectId && !t.doneOn && !data.timer && (
                <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
                  <Button
                    kind="quiet"
                    icon="play"
                    label="Start session"
                    onPress={() => {
                      setTimer({ subjectId, taskId: t.id, savedMs: 0, runningSince: Date.now() });
                      onStart();
                    }}
                  />
                </View>
              )}
            </Fragment>
          );
        })}
      </Card>
    </>
  );
}
