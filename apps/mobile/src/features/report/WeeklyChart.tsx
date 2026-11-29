import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReportDay } from '@rpg/api';
import { formatDay, formatMinutes } from '@/lib/format';

const PLOT_HEIGHT = 140;
const BAR = '#3b82f6';
const TARGET = '#6b7280'; // mid gray: visible on light and dark surfaces

function statusMark(d: ReportDay): string {
  if (d.success === true) return '✓';
  if (d.success === false) return '✗';
  return '·';
}

/**
 * Studied minutes per day (one series, so no legend) with the day's target as a
 * thin tick. Tap a day for its exact numbers (touch stand-in for a hover tooltip).
 */
export function WeeklyChart({ days }: { days: ReportDay[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(60, ...days.map((d) => Math.max(d.studiedMinutes, d.targetMinutes)));
  const y = (minutes: number) => (minutes / max) * PLOT_HEIGHT;
  const picked = selected !== null ? days[selected] : undefined;

  return (
    <View style={styles.root}>
      <Text style={styles.title}>하루 공부 시간 (가로 눈금 = 그날 목표)</Text>
      <View style={styles.plot}>
        {days.map((d, i) => (
          <Pressable
            key={d.day}
            style={styles.column}
            onPress={() => setSelected(i === selected ? null : i)}
            accessibilityLabel={`${formatDay(d.day)} ${formatMinutes(d.studiedMinutes)} / 목표 ${formatMinutes(d.targetMinutes)}`}
          >
            <View style={[styles.columnInner, i === selected ? styles.columnSelected : null]}>
              {d.studiedMinutes > 0 ? <View style={[styles.bar, { height: Math.max(2, y(d.studiedMinutes)) }]} /> : null}
              {d.targetMinutes > 0 ? <View style={[styles.target, { bottom: y(d.targetMinutes) }]} /> : null}
            </View>
          </Pressable>
        ))}
      </View>
      <View style={styles.labels}>
        {days.map((d) => (
          <View key={d.day} style={styles.labelCell}>
            <Text style={styles.status}>{statusMark(d)}</Text>
            <Text style={styles.dayLabel}>{formatDay(d.day).split(' ')[1]}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.detail}>
        {picked
          ? `${formatDay(picked.day)} · ${formatMinutes(picked.studiedMinutes)} / 목표 ${formatMinutes(picked.targetMinutes)}` +
            ` · XP ${picked.xpDelta >= 0 ? '+' : ''}${picked.xpDelta} · HP ${picked.hpDelta >= 0 ? '+' : ''}${picked.hpDelta}`
          : '막대를 누르면 그날의 기록이 보입니다. ✓ 성공 · ✗ 실패 · 정산 전'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6 },
  title: { fontWeight: '700' },
  plot: {
    height: PLOT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    borderBottomWidth: 1,
    borderColor: '#8886',
  },
  column: { flex: 1, height: '100%' },
  columnInner: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', borderRadius: 4 },
  columnSelected: { backgroundColor: '#8882' },
  bar: { width: '60%', backgroundColor: BAR, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  target: { position: 'absolute', left: '10%', right: '10%', height: 2, backgroundColor: TARGET },
  labels: { flexDirection: 'row', gap: 2 },
  labelCell: { flex: 1, alignItems: 'center' },
  status: { fontWeight: '700' },
  dayLabel: { fontSize: 12, opacity: 0.7 },
  detail: { fontSize: 13, opacity: 0.8 },
});
