import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps, ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addMonths, formatDate, formatTime, fromMinutes, MONTHS, monthGrid, parseKey, todayKey, WEEKDAYS } from '../lib/dates';
import { useStore } from '../store';
import { color, radius, space, type } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 20, tint = color.muted }: { name: IconName; size?: number; tint?: string }) => (
  <Ionicons name={name} size={size} color={tint} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />
);

/** Page frame of every column: title, optional action, scrolling content. */
export function Screen({ title, action, top, children }: { title: string; action?: ReactNode; top?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { saveFailed } = useStore();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top }}>
      <View style={s.width}>
        <View style={s.header}>
          <Text style={[type.title, { flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{title}</Text>
          {action}
        </View>
        {saveFailed && (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
            <Notice tone="danger" text="Your last change could not be saved. Check that the phone has free space." />
          </View>
        )}
        {top && <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>{top}</View>}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.width, s.content]}>
        {children}
      </ScrollView>
    </View>
  );
}

/** Frame of every add/edit form, with its buttons fixed at the bottom. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: color.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.width, s.content, { paddingTop: space.lg }]}>
        {children}
      </ScrollView>
      {footer && (
        <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <View style={[s.width, { flexDirection: 'row', gap: space.sm }]}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

export const Card = ({ children, pad = true }: { children: ReactNode; pad?: boolean }) => (
  <View style={[s.card, pad && { padding: space.lg }]}>{children}</View>
);

export function Button({ label, icon, onPress, kind = 'primary', grow }: { label: string; icon?: IconName; onPress: () => void; kind?: 'primary' | 'quiet' | 'danger'; grow?: boolean }) {
  const fg = kind === 'primary' ? color.onBrand : kind === 'danger' ? color.danger : color.brand;
  const bg = kind === 'primary' ? color.brand : kind === 'danger' ? color.dangerSoft : color.brandSoft;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.button, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }, grow && { flex: 1 }]}
    >
      {icon && <Icon name={icon} size={18} tint={fg} />}
      <Text style={{ fontSize: 16, fontWeight: '600', color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** Deleting takes two taps, so nothing is lost by accident. */
export function DeleteButton({ onDelete, label = 'Delete', icon = 'trash-outline' }: { onDelete: () => void; label?: string; icon?: IconName }) {
  const [armed, setArmed] = useState(false);
  return <Button kind="danger" icon={icon} label={armed ? 'Tap again' : label} onPress={() => (armed ? onDelete() : setArmed(true))} />;
}

export function IconButton({ name, label, onPress, tint }: { name: IconName; label: string; onPress: () => void; tint?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.iconButton, pressed && { backgroundColor: color.sunken }]}>
      <Icon name={name} size={22} tint={tint ?? color.brand} />
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.segmented} accessibilityRole="tablist">
      {options.map((o) => (
        <Pressable key={o} accessibilityRole="tab" accessibilityState={{ selected: o === value }} aria-selected={o === value} onPress={() => onChange(o)} style={[s.segment, o === value && s.segmentOn]}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: o === value ? color.ink : color.muted }}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, on, onPress, tint = color.brand, soft = color.brandSoft }: { label: string; on: boolean; onPress: () => void; tint?: string; soft?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      aria-pressed={on}
      onPress={onPress}
      style={[s.chip, { borderColor: on ? tint : color.line, backgroundColor: on ? soft : color.card }]}
    >
      <Text style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? tint : color.muted }}>{label}</Text>
    </Pressable>
  );
}

export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <Field label={label}>
      <View style={s.wrap}>
        {options.map((o) => (
          <Chip key={o} label={o} on={o === value} onPress={() => onChange(o)} />
        ))}
      </View>
    </Field>
  );
}

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <View style={{ gap: space.sm }}>
    <Text style={type.label}>{label}</Text>
    {children}
  </View>
);

export const Input = (p: TextInputProps) => <TextInput placeholderTextColor={color.muted} {...p} style={[s.input, p.multiline && { minHeight: 96, textAlignVertical: 'top' }, p.style]} />;

export function Notice({ text, tone = 'warn' }: { text: string; tone?: 'warn' | 'danger' }) {
  const fg = tone === 'warn' ? color.warn : color.danger;
  return (
    <View accessibilityRole="alert" style={[s.notice, { backgroundColor: tone === 'warn' ? color.warnSoft : color.dangerSoft }]}>
      <Icon name="alert-circle-outline" tint={fg} />
      <Text style={{ flex: 1, fontSize: 15, color: fg }}>{text}</Text>
    </View>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      <Icon name={icon} size={32} tint={color.brand} />
      <Text style={type.heading}>{title}</Text>
      <Text style={[type.body, { color: color.muted, textAlign: 'center' }]}>{text}</Text>
      {action}
    </View>
  );
}

export const Progress = ({ ratio, label }: { ratio: number; label: string }) => (
  <View accessibilityRole="progressbar" accessibilityLabel={label} style={s.track}>
    <View style={{ width: `${Math.round(ratio * 100)}%`, height: '100%', borderRadius: radius.pill, backgroundColor: color.brand }} />
  </View>
);

function FieldButton({ icon, text, empty, open, onPress, onClear }: { icon: IconName; text: string; empty: boolean; open: boolean; onPress: () => void; onClear?: () => void }) {
  return (
    <View style={[s.input, s.fieldButton, open && { borderColor: color.brand }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={s.fieldPress}>
        <Icon name={icon} />
        <Text style={[type.body, empty && { color: color.muted }]}>{text}</Text>
      </Pressable>
      {onClear && !empty && <IconButton name="close" label="Clear" onPress={onClear} tint={color.muted} />}
    </View>
  );
}

export function DateField({ label, value, onChange, required }: { label: string; value?: string; onChange: (v?: string) => void; required?: boolean }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value ?? todayKey());
  const { y, m } = parseKey(month);
  return (
    <Field label={label}>
      <FieldButton
        icon="calendar-outline"
        text={value ? formatDate(value, true) : 'No date'}
        empty={!value}
        open={open}
        onPress={() => {
          setMonth(value ?? todayKey());
          setOpen(!open);
        }}
        onClear={required ? undefined : () => onChange(undefined)}
      />
      {open && (
        <Card>
          <MonthHeader label={`${MONTHS[m - 1]} ${y}`} onPrev={() => setMonth(addMonths(month, -1, 1))} onNext={() => setMonth(addMonths(month, 1, 1))} />
          <MonthCells
            y={y}
            m={m}
            selected={value}
            onSelect={(d) => {
              onChange(d);
              setOpen(false);
            }}
          />
        </Card>
      )}
    </Field>
  );
}

export const MonthHeader = ({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) => (
  <View style={s.monthHeader}>
    <IconButton name="chevron-back" label="Previous" onPress={onPrev} />
    <Text style={type.heading}>{label}</Text>
    <IconButton name="chevron-forward" label="Next" onPress={onNext} />
  </View>
);

export function MonthCells({ y, m, selected, onSelect, below, describe }: { y: number; m: number; selected?: string; onSelect: (d: string) => void; below?: (d: string) => ReactNode; describe?: (d: string) => string }) {
  const { today } = useStore();
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={[type.small, { flex: 1, textAlign: 'center', paddingVertical: space.xs }]}>{w}</Text>
        ))}
      </View>
      {monthGrid(y, m).map((week, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {week.map((d, j) =>
            d ? (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={formatDate(d, true) + (describe?.(d) ?? '')} accessibilityState={{ selected: d === selected }} onPress={() => onSelect(d)} style={s.dayCell}>
                <View style={[s.dayNumber, d === today && { backgroundColor: color.today }, d === selected && { backgroundColor: color.brand }]}>
                  <Text style={{ fontSize: 16, fontWeight: d === today || d === selected ? '700' : '400', color: d === selected ? color.onBrand : color.ink }}>{parseKey(d).d}</Text>
                </View>
                {below?.(d)}
              </Pressable>
            ) : (
              <View key={j} style={s.dayCell} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

export function TimeField({ label, value, onChange, required }: { label: string; value?: string; onChange: (v?: string) => void; required?: boolean }) {
  const [open, setOpen] = useState(false);
  const [h, m] = (value ?? '09:00').split(':').map(Number);
  return (
    <Field label={label}>
      <FieldButton icon="time-outline" text={value ? formatTime(value) : 'No time'} empty={!value} open={open} onPress={() => setOpen(!open)} onClear={required ? undefined : () => onChange(undefined)} />
      {open && (
        <Card>
          <View style={{ gap: space.sm }}>
            <Text style={type.small}>Hour</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentOffset={{ x: Math.max(0, h - 1) * 76, y: 0 }} contentContainerStyle={{ gap: space.sm }}>
              {HOURS.map((x) => (
                <Chip key={x} label={`${x % 12 || 12} ${x < 12 ? 'am' : 'pm'}`} on={!!value && x === h} onPress={() => onChange(fromMinutes(x * 60 + m))} />
              ))}
            </ScrollView>
            <Text style={type.small}>Minute</Text>
            <View style={s.wrap}>
              {MINUTES.map((x) => (
                <Chip key={x} label={String(x).padStart(2, '0')} on={!!value && x === m} onPress={() => onChange(fromMinutes(h * 60 + x))} />
              ))}
            </View>
          </View>
        </Card>
      )}
    </Field>
  );
}

const s = StyleSheet.create({
  width: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, minHeight: 68 },
  content: { paddingHorizontal: space.lg, paddingBottom: 40, gap: space.lg },
  footer: { backgroundColor: color.card, borderTopWidth: 1, borderColor: color.line, paddingTop: space.md, paddingHorizontal: space.lg },
  card: { backgroundColor: color.card, borderRadius: radius.md, borderWidth: 1, borderColor: color.line, overflow: 'hidden' },
  button: { minHeight: 48, borderRadius: radius.sm, paddingHorizontal: space.lg, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', backgroundColor: color.sunken, borderRadius: radius.sm, padding: 3 },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  segmentOn: { backgroundColor: color.card },
  chip: { minHeight: 40, minWidth: 44, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { minHeight: 48, borderWidth: 1, borderColor: color.line, borderRadius: radius.sm, backgroundColor: color.card, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: color.ink },
  fieldButton: { paddingVertical: 0, paddingRight: 0, flexDirection: 'row', alignItems: 'center' },
  fieldPress: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { flexDirection: 'row', gap: 10, padding: space.md, borderRadius: radius.sm },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: 40, paddingHorizontal: space.lg },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: color.sunken, overflow: 'hidden' },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayCell: { flex: 1, minHeight: 48, alignItems: 'center', paddingTop: 2 },
  dayNumber: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
