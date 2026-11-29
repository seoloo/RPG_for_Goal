import { StyleSheet, Text, View } from 'react-native';
import type { TodayStatus } from '@rpg/api';
import { StatBar } from '@/features/character/StatBar';
import { formatMinutes } from '@/lib/format';

/** Today's quota. All numbers come from the server; nothing here is computed from the phone clock. */
export function TodayCard({ status }: { status: TodayStatus }) {
  if (status.goals.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>오늘의 할당량 없음</Text>
        <Text style={styles.muted}>목표를 만들면 하루 할당량이 생깁니다.</Text>
      </View>
    );
  }

  const done = status.remainingMinutes === 0;
  const lost = !done && status.slackMinutes < 0;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {done ? '✓ 오늘 할당량 완료 · 자유 시간' : `남은 할당량 ${formatMinutes(status.remainingMinutes)}`}
      </Text>
      {status.goals.map((g) => (
        <StatBar
          key={g.goalId}
          label={g.title}
          value={g.studiedMinutes}
          max={g.targetMinutes}
          color={g.remainingMinutes === 0 ? '#16a34a' : '#3b82f6'}
        />
      ))}
      <Text style={styles.muted}>마감까지 {formatMinutes(status.minutesLeftInDay)}</Text>
      {!done ? (
        <Text style={[styles.slack, lost ? styles.danger : status.slackMinutes <= 60 ? styles.warn : null]}>
          {lost
            ? '✗ 남은 시간보다 할당량이 많아 오늘은 실패가 확정입니다.'
            : `여유 ${formatMinutes(status.slackMinutes)} (이 시간 안에 시작해야 맞출 수 있음)`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 8 },
  title: { fontSize: 18, fontWeight: '700' },
  muted: { opacity: 0.7 },
  slack: { fontWeight: '600' },
  warn: { color: '#b45309' },
  danger: { color: '#e5484d' },
});
