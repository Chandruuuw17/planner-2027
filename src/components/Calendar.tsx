import { Fragment, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { addDays, addMonths, formatDate, formatTime, makeKey, MONTHS, monthGrid, parseKey, toMinutes, weekDays } from '../lib/dates';
import { DayItems, durationMinutes, itemsOn, layoutDay } from '../lib/model';
import { useStore } from '../store';
import { color, groupColor, radius, space, type } from '../theme';
import { Divider, EntryRow, openEntry, openTask, ProjectRow, Row, TaskRow } from './rows';
import { Card, Chip, MonthCells, MonthHeader } from './ui';

const VIEWS = ['Day', 'Week', 'Month', 'Year'] as const;
const count = (i: DayItems) => i.entries.length + i.tasks.length + i.projects.length + i.repeats.length;

export function Calendar({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { data, today } = useStore();
  const [view, setView] = useState<(typeof VIEWS)[number]>('Month');
  const { y, m } = parseKey(date);
  const week = weekDays(date);
  const step = (n: number) =>
    onDate(view === 'Day' ? addDays(date, n) : view === 'Week' ? addDays(date, 7 * n) : addMonths(date, view === 'Month' ? n : 12 * n));
  const label =
    view === 'Day' ? formatDate(date, true) : view === 'Week' ? `${formatDate(week[0]).slice(4)} to ${formatDate(week[6]).slice(4)}` : view === 'Month' ? `${MONTHS[m - 1]} ${y}` : String(y);

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {VIEWS.map((v) => (
          <Chip key={v} label={v} on={v === view} onPress={() => setView(v)} />
        ))}
        {date !== today && <Chip label="Go to today" on={false} onPress={() => onDate(today)} />}
      </View>
      <MonthHeader label={label} onPrev={() => step(-1)} onNext={() => step(1)} />

      {view === 'Month' && (
        <>
          <Card pad={false}>
            <View style={{ padding: space.sm }}>
              <MonthCells
                y={y}
                m={m}
                selected={date}
                onSelect={onDate}
                describe={(d) => `, ${count(itemsOn(data, d))} planned`}
                below={(d) => <Dots items={itemsOn(data, d)} />}
              />
            </View>
          </Card>
          <Agenda date={date} />
        </>
      )}
      {view === 'Week' && week.map((d) => <Agenda key={d} date={d} />)}
      {view === 'Day' && <DayView date={date} />}
      {view === 'Year' && (
        <YearView
          y={y}
          onMonth={(d) => {
            onDate(d);
            setView('Month');
          }}
        />
      )}
    </View>
  );
}

function Dots({ items }: { items: DayItems }) {
  const colors = [...items.entries.map(() => color.brand), ...items.projects.map(() => groupColor.Projects.fg), ...[...items.tasks, ...items.repeats].map((t) => groupColor[t.group].fg)];
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: 6, marginTop: 2 }}>
      {colors.slice(0, 3).map((c, i) => (
        <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c }} />
      ))}
    </View>
  );
}

function DueItems({ items }: { items: DayItems }) {
  return (
    <>
      {items.projects.map(({ project, kind }, i) => (
        <Fragment key={project.id + kind}>
          {i > 0 && <Divider />}
          <ProjectRow project={project} note={kind === 'due' ? 'Project due' : 'Project starts'} />
        </Fragment>
      ))}
      {items.tasks.map((t, i) => (
        <Fragment key={t.id}>
          {(i > 0 || items.projects.length > 0) && <Divider />}
          <TaskRow task={t} showDate={false} />
        </Fragment>
      ))}
      {items.repeats.map((t, i) => (
        <Fragment key={t.id}>
          {(i > 0 || items.projects.length + items.tasks.length > 0) && <Divider />}
          <Row title={t.name} detail={`${t.group}, repeats ${t.repeat.toLowerCase()}`} value={t.time ? formatTime(t.time) : ''} onPress={() => openTask(t.id)} />
        </Fragment>
      ))}
    </>
  );
}

function Agenda({ date }: { date: string }) {
  const { data, today } = useStore();
  const items = itemsOn(data, date);
  return (
    <View style={{ gap: space.sm }}>
      <Text style={type.heading}>{date === today ? `Today, ${formatDate(date)}` : formatDate(date)}</Text>
      {count(items) === 0 ? (
        <Text style={[type.body, { color: color.muted }]}>Nothing planned</Text>
      ) : (
        <Card pad={false}>
          {items.entries.map((e, i) => (
            <Fragment key={e.id}>
              {i > 0 && <Divider />}
              <EntryRow entry={e} />
            </Fragment>
          ))}
          {items.entries.length > 0 && count(items) > items.entries.length && <Divider />}
          <DueItems items={items} />
        </Card>
      )}
    </View>
  );
}

const HOUR = 56;
const GUTTER = 60;

function DayView({ date }: { date: string }) {
  const { data } = useStore();
  const items = itemsOn(data, date);
  const [width, setWidth] = useState(0);
  // The working day, stretched when something falls outside it.
  const first = Math.min(7, ...items.entries.map((e) => Math.floor(toMinutes(e.start) / 60)));
  const last = Math.max(21, ...items.entries.map((e) => Math.ceil(toMinutes(e.end) / 60)));
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  return (
    <>
      {count(items) > items.entries.length && (
        <Card pad={false}>
          <DueItems items={items} />
        </Card>
      )}
      <Card pad={false}>
        <View style={{ height: hours.length * HOUR }} onLayout={(e) => setWidth(e.nativeEvent.layout.width - GUTTER - space.sm)}>
          {hours.map((h, i) => (
            <Pressable
              key={h}
              accessibilityRole="button"
              accessibilityLabel={`Add at ${formatTime(`${h}:00`)}`}
              onPress={() => openEntry('new', { date, start: `${String(h).padStart(2, '0')}:00` })}
              style={[s.hour, { top: i * HOUR }, i > 0 && { borderTopWidth: 1 }]}
            >
              <Text style={[type.small, { width: GUTTER, paddingLeft: space.md, paddingTop: 4 }]}>{`${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`}</Text>
            </Pressable>
          ))}
          {width > 0 &&
            layoutDay(items.entries).map(({ entry, col, cols }) => {
              const height = Math.max(24, (durationMinutes(entry) / 60) * HOUR - 2);
              return (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${entry.title}, ${formatTime(entry.start)} to ${formatTime(entry.end)}`}
                  onPress={() => openEntry(entry.id)}
                  style={[s.block, { top: (toMinutes(entry.start) / 60 - first) * HOUR + 1, height, left: GUTTER + (col * width) / cols, width: width / cols - 4 }]}
                >
                  <Text numberOfLines={height > 50 ? 2 : 1} style={{ fontSize: 14, fontWeight: '600', color: color.brand }}>{entry.title}</Text>
                  {height > 50 && <Text numberOfLines={1} style={{ fontSize: 13, color: color.brand }}>{formatTime(entry.start)} to {formatTime(entry.end)}</Text>}
                </Pressable>
              );
            })}
        </View>
      </Card>
    </>
  );
}

function YearView({ y, onMonth }: { y: number; onMonth: (d: string) => void }) {
  const { data, today } = useStore();
  const wide = useWindowDimensions().width >= 600;
  const busy = useMemo(() => {
    const days = MONTHS.flatMap((_, i) => monthGrid(y, i + 1).flat()).filter((d) => d !== null);
    return new Set(days.filter((d) => count(itemsOn(data, d)) > 0));
  }, [data, y]);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {MONTHS.map((name, i) => (
        <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Open ${name} ${y}`} onPress={() => onMonth(makeKey(y, i + 1, 1))} style={[s.mini, { flexBasis: wide ? '30%' : '46%' }]}>
          <Text style={[type.strong, { marginBottom: space.xs }]}>{name}</Text>
          {monthGrid(y, i + 1).map((week, w) => (
            <View key={w} style={{ flexDirection: 'row' }}>
              {week.map((d, j) => (
                <View key={j} style={[s.miniDay, !!d && busy.has(d) && { backgroundColor: color.brandSoft }, !!d && d === today && { backgroundColor: color.today }]}>
                  <Text style={{ fontSize: 11, color: d && busy.has(d) ? color.brand : color.muted, fontWeight: d && busy.has(d) ? '700' : '400' }}>{d ? parseKey(d).d : ''}</Text>
                </View>
              ))}
            </View>
          ))}
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  hour: { position: 'absolute', left: 0, right: 0, height: HOUR, borderColor: color.line },
  block: { position: 'absolute', backgroundColor: color.brandSoft, borderLeftWidth: 4, borderColor: color.brand, borderRadius: 6, paddingHorizontal: space.sm, paddingVertical: 2, overflow: 'hidden' },
  mini: { flexGrow: 1, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 10 },
  miniDay: { flex: 1, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 4 },
});
