import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Calendar } from '../../components/Calendar';
import { Divider, openEntry, openTask, ProjectRow, TaskRow } from '../../components/rows';
import { Button, Card, Chip, Empty, IconButton, Input, Screen, Segmented } from '../../components/ui';
import { filterTasks, Group, groupLabel, GROUPS, newId, sortTasks, STATUSES, When } from '../../lib/model';
import { useStore } from '../../store';
import { color, groupColor, space, type } from '../../theme';

const PARTS = ['Calendar', 'Projects', 'To-do'] as const;

export default function Planner() {
  const { today } = useStore();
  const [part, setPart] = useState<(typeof PARTS)[number]>('Calendar');
  // The calendar opens on 2027 until the year begins.
  const [date, setDate] = useState(today < '2027-01-01' ? '2027-01-01' : today);
  const add = () => (part === 'Calendar' ? openEntry('new', { date }) : part === 'Projects' ? router.push({ pathname: '/project', params: { id: 'new' } }) : openTask('new'));
  return (
    <Screen
      title="Planner"
      action={<Button icon="add" label={part === 'Calendar' ? 'Entry' : part === 'Projects' ? 'Project' : 'Task'} onPress={add} />}
      top={<Segmented options={PARTS} value={part} onChange={setPart} />}
    >
      {part === 'Calendar' && <Calendar date={date} onDate={setDate} />}
      {part === 'Projects' && <Projects />}
      {part === 'To-do' && <Todo />}
    </Screen>
  );
}

function Projects() {
  const { data } = useStore();
  if (!data.projects.length)
    return <Empty icon="briefcase-outline" title="No projects yet" text="Add a project with its dates, then give it tasks. Its dates show on the calendar." />;
  const order = ['Active', 'Planned', 'On hold', 'Finished'] satisfies (typeof STATUSES)[number][];
  return order
    .map((status) => ({ status, list: data.projects.filter((p) => p.status === status) }))
    .filter((g) => g.list.length)
    .map(({ status, list }) => (
      <View key={status} style={{ gap: space.sm }}>
        <Text style={type.heading}>{status}</Text>
        <Card pad={false}>
          {list.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && <Divider />}
              <ProjectRow project={p} />
            </Fragment>
          ))}
        </Card>
      </View>
    ));
}

const WHENS: When[] = ['All', 'Today', 'This week', 'Overdue'];

function Todo() {
  const { data, today, saveTask } = useStore();
  const [when, setWhen] = useState<When>('All');
  const [group, setGroup] = useState<Group | 'All'>('All');
  const [showDone, setShowDone] = useState(false);
  const [name, setName] = useState('');

  const found = filterTasks(data.tasks, when, group, today);
  const shown = found.filter((t) => showDone || !t.doneOn);
  const doneCount = found.filter((t) => t.doneOn).length;
  const sections = GROUPS.map((g) => ({ g, list: sortTasks(shown.filter((t) => t.group === g)) })).filter((x) => x.list.length);

  const quickAdd = () => {
    if (!name.trim()) return;
    // Under a "Today" or "This week" filter the new task is due today, so it stays in view.
    const due = when === 'Today' || when === 'This week' ? today : undefined;
    if (when === 'Overdue') setWhen('All');
    saveTask({ id: newId(), name: name.trim(), group: group === 'All' ? 'Personal' : group, priority: 'Normal', repeat: 'Never', subtasks: [], due });
    setName('');
  };

  return (
    <>
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Input value={name} onChangeText={setName} placeholder={`Add a ${group === 'All' ? 'Personal' : group} task`} accessibilityLabel="New task name" onSubmitEditing={quickAdd} returnKeyType="done" submitBehavior="submit" />
        </View>
        <IconButton name="add-circle" label="Add task" onPress={quickAdd} />
      </View>
      <View style={{ gap: space.sm }}>
        <Row>
          {WHENS.map((w) => (
            <Chip key={w} label={w} on={w === when} onPress={() => setWhen(w)} />
          ))}
        </Row>
        <Row>
          <Chip label="Every group" on={group === 'All'} onPress={() => setGroup('All')} />
          {GROUPS.map((g) => (
            <Chip key={g} label={g} on={g === group} onPress={() => setGroup(g)} tint={groupColor[g].fg} soft={groupColor[g].bg} />
          ))}
        </Row>
      </View>
      {!sections.length && (
        <Empty icon="checkmark-done-outline" title={data.tasks.length ? 'Nothing here' : 'No tasks yet'} text={data.tasks.length ? 'No open tasks match these filters.' : 'Type a name above and add it. Dates, priority and steps are optional.'} />
      )}
      {sections.map(({ g, list }) => (
        <View key={g} style={{ gap: space.sm }}>
          <Text style={[type.heading, { color: groupColor[g].fg }]}>{groupLabel(g)} <Text style={type.small}>{list.length}</Text></Text>
          <Card pad={false}>
            {list.map((t, i) => (
              <Fragment key={t.id}>
                {i > 0 && <Divider />}
                <TaskRow task={t} />
              </Fragment>
            ))}
          </Card>
        </View>
      ))}
      {doneCount > 0 && <Button kind="quiet" label={showDone ? 'Hide finished tasks' : `Show ${doneCount} finished`} onPress={() => setShowDone(!showDone)} />}
    </>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg, backgroundColor: color.bg }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
    {children}
  </ScrollView>
);
