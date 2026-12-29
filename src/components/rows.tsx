import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime, relativeDate } from '../lib/dates';
import { formatMinutes } from '../lib/fitness';
import { COMPANY, Entry, isOverdue, Project, projectProgress, Task } from '../lib/model';
import { useStore } from '../store';
import { color, groupColor, radius, space, type } from '../theme';
import { Icon, Progress } from './ui';

export const openTask = (id: string, extra: Record<string, string> = {}) => router.push({ pathname: '/task', params: { id, ...extra } });
export const openEntry = (id: string, extra: Record<string, string> = {}) => router.push({ pathname: '/entry', params: { id, ...extra } });

export function TaskRow({ task, showDate = true }: { task: Task; showDate?: boolean }) {
  const { data, toggle, today } = useStore();
  const late = isOverdue(task, today);
  const project = data.projects.find((p) => p.id === task.projectId);
  const subDone = task.subtasks.filter((x) => x.done).length;
  const details = [
    showDate && task.due && !late && relativeDate(task.due, today),
    task.time && formatTime(task.time),
    task.group === 'Business' && COMPANY,
    project?.name,
    data.subjects.find((x) => x.id === task.subjectId)?.name,
    task.minutes && formatMinutes(task.minutes),
    task.subtasks.length > 0 && `${subDone} of ${task.subtasks.length} steps`,
    task.repeat !== 'Never' && task.repeat,
  ].filter(Boolean);
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`Done: ${task.name}`} accessibilityState={{ checked: !!task.doneOn }} aria-checked={!!task.doneOn} onPress={() => toggle(task.id)} style={s.check}>
        <View style={[s.box, { borderColor: groupColor[task.group].fg }, !!task.doneOn && { backgroundColor: groupColor[task.group].fg }]}>
          {task.doneOn && <Icon name="checkmark" size={16} tint="#fff" />}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => openTask(task.id)} style={s.main}>
        <Text style={[type.body, !!task.doneOn && { color: color.muted, textDecorationLine: 'line-through' }]}>{task.name}</Text>
        {(late || details.length > 0) && (
          <Text style={type.small}>
            {late && <Text style={{ color: color.danger, fontWeight: '700' }}>Overdue, {relativeDate(task.due!, today)}{details.length ? '  ·  ' : ''}</Text>}
            {details.join('  ·  ')}
          </Text>
        )}
      </Pressable>
      {task.priority === 'High' && !task.doneOn && (
        <View style={s.high}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: color.danger }}>High</Text>
        </View>
      )}
    </View>
  );
}

export function EntryRow({ entry }: { entry: Entry }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => openEntry(entry.id)} style={[s.row, { paddingHorizontal: space.lg, gap: space.md }]}>
      <View style={{ width: 72 }}>
        <Text style={[type.small, { color: color.ink, fontWeight: '600' }]}>{formatTime(entry.start)}</Text>
        <Text style={type.small}>{formatTime(entry.end)}</Text>
      </View>
      <View style={{ width: 4, alignSelf: 'stretch', marginVertical: space.sm, borderRadius: 2, backgroundColor: color.brand }} />
      <Text style={[type.body, { flex: 1, paddingVertical: space.md }]}>{entry.title}</Text>
    </Pressable>
  );
}

export function ProjectRow({ project, note }: { project: Project; note?: string }) {
  const { data, today } = useStore();
  const p = projectProgress(data.tasks, project.id);
  const status = p.total ? `${p.done} of ${p.total} tasks done` : 'No tasks yet';
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/project', params: { id: project.id } })} style={{ padding: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
        <Text style={[type.strong, { flex: 1 }]}>{project.name}</Text>
        <Text style={[type.strong, { color: color.brand }]}>{Math.round(p.ratio * 100)}%</Text>
      </View>
      <Progress ratio={p.ratio} label={`${project.name}: ${status}`} />
      <Text style={type.small}>{note ?? [project.status, status, project.due && `due ${relativeDate(project.due, today)}`].filter(Boolean).join('  ·  ')}</Text>
    </Pressable>
  );
}

export const Divider = () => <View style={{ height: 1, backgroundColor: color.line }} />;

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  check: { width: 52, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minHeight: 56, justifyContent: 'center', paddingVertical: space.sm, paddingRight: space.md, gap: 2 },
  high: { backgroundColor: color.dangerSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, marginRight: space.md },
});

/** A plain line with a value on the right; opens something when `onPress` is given. */
export function Row({ title, detail, value, onPress }: { title: string; detail?: string; value: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={[s.row, { paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.md }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.body}>{title}</Text>
        {!!detail && <Text style={type.small} numberOfLines={2}>{detail}</Text>}
      </View>
      <Text style={type.strong}>{value}</Text>
      {onPress && <Icon name="chevron-forward" size={18} />}
    </Pressable>
  );
}
