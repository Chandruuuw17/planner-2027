import { router } from 'expo-router';
import { Fragment, ReactNode, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { relativeDate } from '../lib/dates';
import { formatKm, formatMinutes, kmOn } from '../lib/fitness';
import { health } from '../lib/health';
import { Bucket, buckets, daily, formatValue, Measure, Period, periodLabel, PERIODS, stepPeriod } from '../lib/records';
import { useStore } from '../store';
import { color, space, type } from '../theme';
import { BarChart } from './BarChart';
import { Divider, Row, TaskRow } from './rows';
import { Button, Card, Chip, MonthHeader, Progress } from './ui';

const MEASURES: { measure: Measure; title: string; none: string }[] = [
  { measure: 'walk', title: 'Walking', none: 'No distance' },
  { measure: 'study', title: 'Study time', none: 'No study time' },
  { measure: 'tasks', title: 'Tasks done', none: 'No tasks done' },
];

export function Charts() {
  const { today } = useStore();
  const [period, setPeriod] = useState<Period>('Week');
  const [date, setDate] = useState(today);
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {PERIODS.map((p) => (
          <Chip key={p} label={p} on={p === period} onPress={() => setPeriod(p)} />
        ))}
      </View>
      <MonthHeader label={periodLabel(period, date)} onPrev={() => setDate(stepPeriod(period, date, -1, today))} onNext={() => setDate(stepPeriod(period, date, 1, today))} />
      {MEASURES.map((m) =>
        period === 'Day' ? (
          <DayCard key={m.measure} {...m} date={date} />
        ) : (
          // A new period starts with nothing picked.
          <ChartCard
            key={`${m.measure} ${period} ${periodLabel(period, date)}`}
            {...m}
            period={period}
            date={date}
            onMonth={(d) => {
              setDate(d > today ? today : d);
              setPeriod('Month');
            }}
          />
        ),
      )}
      {period === 'Day' && <DayWorkouts date={date} />}
    </View>
  );
}

function ChartCard({ measure, title, none, period, date, onMonth }: { measure: Measure; title: string; none: string; period: Exclude<Period, 'Day'>; date: string; onMonth: (d: string) => void }) {
  const { data, today } = useStore();
  const [picked, setPicked] = useState<Bucket>();
  const bars = useMemo(() => buckets(daily(data, measure), period, date), [data, measure, period, date]);
  const total = bars.reduce((n, b) => n + b.value, 0);
  const active = bars.filter((b) => b.value > 0).length;
  const goal = measure === 'walk' && period !== 'Year' ? data.walkGoal : undefined;
  const now = picked && bars.find((b) => b.key === picked.key);
  const unit = period === 'Year' ? 'month' : 'day';
  return (
    <Card>
      <Text style={type.label}>{title}{measure === 'walk' ? ', km' : measure === 'study' ? ', hours' : ''}</Text>
      <Text style={{ fontSize: 24, fontWeight: '700', color: color.ink, marginTop: 2 }}>{total ? formatValue(measure, total) : none}</Text>
      {active > 0 && <Text style={type.small}>On {active} {active === 1 ? unit : `${unit}s`}. Tap a bar for details.</Text>}
      {goal !== undefined && <Text style={type.small}>Dashed line: goal {formatKm(goal)} km</Text>}
      <BarChart measure={measure} bars={bars} goal={goal} selected={now?.key} onSelect={(b) => setPicked(b.key === picked?.key ? undefined : b)} />
      {now && (
        <View style={{ gap: space.sm, marginTop: space.md }}>
          <Text style={type.strong}>{period === 'Year' ? now.name : relativeDate(now.key, today)}: {formatValue(measure, now.value)}</Text>
          {period === 'Year' ? now.key <= today && <Button kind="quiet" label={`Show ${now.name}`} onPress={() => onMonth(now.key)} /> : <DayList measure={measure} date={now.key} />}
        </View>
      )}
    </Card>
  );
}

function DayCard({ measure, title, none, date }: { measure: Measure; title: string; none: string; date: string }) {
  const { data } = useStore();
  const value = measure === 'walk' ? kmOn(data, date) : (daily(data, measure).get(date) ?? 0);
  const goal = measure === 'walk' ? data.walkGoal : undefined;
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <Text style={type.label}>{title}</Text>
        <Text style={{ fontSize: 24, fontWeight: '700', color: color.ink }}>{value ? formatValue(measure, value) : none}</Text>
        {goal !== undefined && (
          <>
            <Progress ratio={Math.min(1, value / goal)} label={`${formatKm(value)} of ${formatKm(goal)} km`} />
            <Text style={type.small}>{value >= goal ? 'Goal reached' : `Goal ${formatKm(goal)} km`}</Text>
          </>
        )}
        <DayList measure={measure} date={date} />
      </View>
    </Card>
  );
}

/** The entries behind one day's figure. */
function DayList({ measure, date }: { measure: Measure; date: string }) {
  const { data } = useStore();
  let rows: { key: string; node: ReactNode }[];
  if (measure === 'walk') {
    const phone = data.healthKm[date];
    rows = [
      ...(phone ? [{ key: 'phone', node: <Row title={`Recorded by ${health.name}`} value={`${formatKm(phone)} km`} /> }] : []),
      ...data.walks
        .filter((w) => w.date === date)
        .map((w) => ({ key: w.id, node: <Row title="Added walk" detail={w.minutes ? formatMinutes(w.minutes) : undefined} value={`${formatKm(w.km)} km`} onPress={() => router.push({ pathname: '/walk', params: { id: w.id } })} /> })),
    ];
  } else if (measure === 'study')
    rows = data.studyLogs
      .filter((l) => l.date === date)
      .map((l) => ({ key: l.id, node: <Row title={data.subjects.find((x) => x.id === l.subjectId)?.name ?? 'Deleted subject'} value={formatMinutes(l.minutes)} onPress={() => router.push({ pathname: '/study', params: { id: l.id } })} /> }));
  else rows = data.tasks.filter((t) => t.doneOn === date).map((t) => ({ key: t.id, node: <TaskRow task={t} showDate={false} /> }));
  if (!rows.length) return null;
  return (
    <Card pad={false}>
      {rows.map((r, i) => (
        <Fragment key={r.key}>
          {i > 0 && <Divider />}
          {r.node}
        </Fragment>
      ))}
    </Card>
  );
}

function DayWorkouts({ date }: { date: string }) {
  const { data } = useStore();
  const list = data.workouts.filter((w) => w.date === date);
  if (!list.length) return null;
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <Text style={type.label}>Workouts</Text>
        <Card pad={false}>
          {list.map((w, i) => (
            <Fragment key={w.id}>
              {i > 0 && <Divider />}
              <Row title={w.type} detail={w.notes} value={formatMinutes(w.minutes)} onPress={() => router.push({ pathname: '/workout', params: { id: w.id } })} />
            </Fragment>
          ))}
        </Card>
      </View>
    </Card>
  );
}
