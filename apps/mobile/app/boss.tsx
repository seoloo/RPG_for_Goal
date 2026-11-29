import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Goal } from '@rpg/api';
import { api } from '@/lib/api';
import { BossCard } from '@/features/boss/BossCard';
import { BossPlanForm } from '@/features/boss/BossPlanForm';
import { useBosses } from '@/features/boss/useBosses';

export default function BossScreen() {
  const { bosses, error, refresh } = useBosses();
  const [goals, setGoals] = useState<Goal[]>([]);

  useEffect(() => {
    void api.goals.list().then((g) => setGoals(g.filter((x) => x.status === 'active')));
  }, []);

  const withoutBoss = goals.filter((g) => !bosses?.some((b) => b.goalId === g.id));

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Text style={styles.intro}>
        시험일까지 필요한 공부 시간이 보스의 HP입니다. 그 목표로 공부한 시간만큼 HP가 깎이고, 시험일 전에 쓰러뜨리면
        보상을 받습니다.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}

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
      {goals.length === 0 ? <Text style={styles.muted}>목표를 먼저 만들어 주세요.</Text> : null}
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
