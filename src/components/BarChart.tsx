import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bucket, formatValue, Measure, niceTop } from '../lib/records';
import { color, space, type } from '../theme';

const HEIGHT = 140;
const AXIS = 34;

/** Bars from a single baseline. Tapping anywhere in a column picks it. */
export function BarChart({ measure, bars, goal, selected, onSelect }: { measure: Measure; bars: Bucket[]; goal?: number; selected?: string; onSelect: (b: Bucket) => void }) {
  const [width, setWidth] = useState(0);
  // Study is kept in minutes and drawn in hours, so the axis reads 1, 2, 3 h.
  const scale = measure === 'study' ? 60 : 1;
  const best = Math.max(0, ...bars.map((b) => b.value));
  const top = niceTop(Math.max(best, goal ?? 0) / scale, measure === 'tasks') * scale;
  const y = (v: number) => (v / top) * HEIGHT;
  const slot = width / bars.length;
  const barWidth = Math.min(24, Math.max(3, slot - (bars.length > 12 ? 2 : 8)));
  const tickText = (v: number) => String(Math.round((v / scale) * 100) / 100);
  return (
    <View style={{ paddingTop: space.lg }}>
      <View style={{ height: HEIGHT, marginLeft: AXIS }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {[0, top / 2, top].map((v) => (
          <View key={v} pointerEvents="none" style={[s.line, { bottom: y(v) }]}>
            <Text style={s.axis}>{tickText(v)}</Text>
          </View>
        ))}
        {width > 0 &&
          bars.map((b, i) => (
            <Pressable
              key={b.key}
              accessibilityRole="button"
              accessibilityLabel={`${b.name}: ${formatValue(measure, b.value)}`}
              accessibilityState={{ selected: b.key === selected }}
              onPress={() => onSelect(b)}
              style={[s.slot, { left: i * slot, width: slot }]}
            >
              <View
                style={{
                  width: barWidth,
                  height: b.value > 0 ? Math.max(2, y(b.value)) : 0,
                  backgroundColor: color.brand,
                  opacity: selected && selected !== b.key ? 0.4 : 1,
                  borderTopLeftRadius: Math.min(4, barWidth / 2),
                  borderTopRightRadius: Math.min(4, barWidth / 2),
                }}
              />
            </Pressable>
          ))}
        {goal !== undefined && width > 0 && (
          <View pointerEvents="none" style={[s.goal, { bottom: y(goal) }]}>
            {Array.from({ length: Math.floor(width / 10) }, (_, i) => (
              <View key={i} style={{ width: 6, height: 1.5, backgroundColor: color.muted }} />
            ))}
          </View>
        )}
      </View>
      <View style={{ height: 20, marginLeft: AXIS }}>
        {width > 0 &&
          bars.map((b, i) =>
            b.tick ? (
              <Text key={b.key} style={[s.tick, { left: i * slot + slot / 2 - 18 }, b.key === selected && { color: color.ink, fontWeight: '700' }]}>
                {b.tick}
              </Text>
            ) : null,
          )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: color.line },
  axis: { ...type.small, fontSize: 12, position: 'absolute', left: -AXIS, top: -8, width: AXIS - 6, textAlign: 'right' },
  slot: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end' },
  goal: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', gap: 4 },
  tick: { position: 'absolute', top: 4, width: 36, textAlign: 'center', fontSize: 12, color: color.muted },
});
