import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BossCard } from '@/features/boss/BossCard';
import { BossPlanForm } from '@/features/boss/BossPlanForm';
import { NewGoalBossForm } from '@/features/boss/NewGoalBossForm';
import { useBosses } from '@/features/boss/useBosses';
import { useActiveGoals } from '@/features/goals/useActiveGoals';
import { useTodayStatus } from '@/features/today/useTodayStatus';

export default function BossScreen() {
  const { bosses, error, refresh } = useBosses();
  const { goals, error: goalsError, refresh: refreshGoals } = useActiveGoals();
  const today = useTodayStatus();

  const withoutBoss = goals.filter((g) => !bosses?.some((b) => b.goalId === g.id));

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Text style={styles.intro}>
        목표마다 보스가 하나씩 있습니다. 시험일까지 필요한 공부 시간이 보스의 HP이고, 그 목표로 공부한 시간만큼 HP가
        깎입니다. 홈에서 목표를 고르면 그 목표의 보스와 싸웁니다.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {goalsError ? <Text style={styles.error}>{goalsError}</Text> : null}

      {bosses?.map((b) => (
        <View key={b.goalId} style={styles.section}>
          <BossCard boss={b} />
          {b.status === 'active' ? (
            <BossPlanForm
              goalId={b.goalId}
              initialDeadline={b.deadline}
              initialHours={Math.round(b.totalMinutes / 60)}
              isNew={false}
              onSaved={() => void refresh()}
            />
          ) : null}
        </View>
      ))}

      {withoutBoss.map((g) => (
        <View key={g.id} style={styles.section}>
          <Text style={styles.heading}>{g.title}: 보스 소환</Text>
          <BossPlanForm
            goalId={g.id}
            initialDeadline={g.targetDate}
            initialHours={null}
            isNew
            onSaved={() => void refresh()}
          />
        </View>
      ))}

      <View style={styles.section}>
        <Text style={styles.heading}>새 목표 추가 · 보스 소환</Text>
        {today.status ? (
          <NewGoalBossForm
            localDay={today.status.localDay}
            minutesLeftInDay={today.status.minutesLeftInDay}
            onCreated={() => void Promise.all([refresh(), refreshGoals(), today.refresh()])}
          />
        ) : (
          <Text style={styles.muted}>{today.error ?? '불러오는 중...'}</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 20 },
  intro: { opacity: 0.8 },
  section: { gap: 12 },
  heading: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.6 },
  error: { color: '#d33' },
});
