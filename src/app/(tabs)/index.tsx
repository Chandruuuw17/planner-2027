import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { Text, View } from 'react-native';
import { Charts } from '../../components/Charts';
import { Divider, EntryRow, ProjectRow, Row, TaskRow } from '../../components/rows';
import { Button, Card, Empty, IconButton, Screen, Segmented } from '../../components/ui';
import { formatDate } from '../../lib/dates';
import { formatKm, formatMinutes, kmOn } from '../../lib/fitness';
import { formatSize, storageUsed } from '../../lib/files';
import { minutesOn } from '../../lib/learning';
import { isOverdue, itemsOn, ownerName, sortTasks } from '../../lib/model';
import { studyStreak, walkStreak } from '../../lib/records';
import { useStore } from '../../store';
import { color, space, type } from '../../theme';

const PARTS = ['Today', 'Charts'] as const;

export default function Records() {
  const [part, setPart] = useState<(typeof PARTS)[number]>('Today');
  return (
    <Screen title="My Records" action={<IconButton name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />} top={<Segmented options={PARTS} value={part} onChange={setPart} />}>
      {part === 'Today' ? <Today /> : <Charts />}
    </Screen>
  );
}

const inRow = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`} in a row`;

function Today() {
  const { data, today } = useStore();
  const name = ownerName(data);
  const doneToday = data.tasks.filter((t) => t.doneOn === today).length;
  const open = sortTasks(data.tasks.filter((t) => !t.doneOn && t.due && t.due <= today));
  const late = open.filter((t) => isOverdue(t, today)).length;
  const { entries } = itemsOn(data, today);
  const projects = data.projects.filter((p) => p.status !== 'Finished');
  const nothing = !data.tasks.length && !data.entries.length && !data.projects.length && !data.walks.length && !data.healthOn && !data.subjects.length;

  return (
    <>
      <View style={{ gap: 2 }}>
        {!!name && <Text style={type.heading}>Hello, {name}</Text>}
        <Text style={[type.body, { color: color.muted }]}>{formatDate(today, true)}</Text>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg }}>
          <Figure value={doneToday} label="done today" />
          <Figure value={open.length - late} label="due today" />
          <Figure value={late} label="overdue" tint={late ? color.danger : undefined} />
          <Figure value={formatKm(kmOn(data, today))} label="km walked" />
          <Figure value={formatMinutes(minutesOn(data, today))} label="studied" />
          <Figure value={formatSize(storageUsed(data))} label="of files" />
        </View>
      </Card>
      {(data.walkGoal !== undefined || data.studyGoal !== undefined) && (
        <Section title="Streaks">
          {data.walkGoal !== undefined && <Row title="Walking goal" value={inRow(walkStreak(data, today), 'day')} />}
          {data.walkGoal !== undefined && data.studyGoal !== undefined && <Divider />}
          {data.studyGoal !== undefined && <Row title="Study target" value={inRow(studyStreak(data, today), 'week')} />}
        </Section>
      )}
      {nothing && (
        <Empty
          icon="calendar-outline"
          title="Plan your first task"
          text="Your progress shows here as you tick off tasks and move projects forward."
          action={<Button label="Open Planner" onPress={() => router.navigate('/planner')} />}
        />
      )}
      {entries.length + open.length > 0 && (
        <Section title="On today">
          {entries.map((e, i) => (
            <Fragment key={e.id}>
              {i > 0 && <Divider />}
              <EntryRow entry={e} />
            </Fragment>
          ))}
          {open.map((t, i) => (
            <Fragment key={t.id}>
              {(i > 0 || entries.length > 0) && <Divider />}
              <TaskRow task={t} showDate={false} />
            </Fragment>
          ))}
        </Section>
      )}
      {projects.length > 0 && (
        <Section title="Project progress">
          {projects.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && <Divider />}
              <ProjectRow project={p} />
            </Fragment>
          ))}
        </Section>
      )}
    </>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ gap: space.sm }}>
    <Text style={type.heading}>{title}</Text>
    <Card pad={false}>{children}</Card>
  </View>
);

const Figure = ({ value, label, tint = color.ink }: { value: number | string; label: string; tint?: string }) => (
  <View style={{ width: '33.3%' }}>
    <Text style={{ fontSize: 28, fontWeight: '700', color: tint }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={type.small}>{label}</Text>
  </View>
);
