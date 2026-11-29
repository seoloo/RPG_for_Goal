import { useState } from 'react';
import { Button, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { Goal, GoalProgress } from '@rpg/api';
import { formatMinutes } from '@/lib/format';

/** Default pick: the first goal still short of today's quota, else the first goal. */
function defaultGoal(goals: Goal[], progress: GoalProgress[] | undefined): string | undefined {
  const behind = goals.find((g) => (progress?.find((p) => p.goalId === g.id)?.remainingMinutes ?? 1) > 0);
  return (behind ?? goals[0])?.id;
}

function remainingLabel(p: GoalProgress | undefined): string {
  if (!p) return '';
  return p.remainingMinutes > 0 ? `${formatMinutes(p.remainingMinutes)} 남음` : '오늘 완료';
}

interface Props {
  goals: Goal[];
  progress: GoalProgress[] | undefined;
  /** Goal of the running session, or null when idle. */
  activeGoalId: string | null;
  onStart: (goalId: string) => void;
  onEnd: () => void;
}

/** Pick which goal to study, then start / end the session. */
export function StudyControls({ goals, progress, activeGoalId, onStart, onEnd }: Props) {
  const [picked, setPicked] = useState<string | null>(null);

  if (goals.length === 0) return <Link href="/goals">목표를 먼저 만들어 주세요</Link>;

  if (activeGoalId) {
    const title = goals.find((g) => g.id === activeGoalId)?.title ?? '목표';
    return (
      <View style={styles.card}>
        <Text style={styles.studying}>'{title}' 공부 중</Text>
        <Text>앱을 벗어나면 시간이 인정되지 않고 HP가 깎입니다.</Text>
        <Button title="공부 종료" onPress={onEnd} />
      </View>
    );
  }

  const selected = goals.find((g) => g.id === picked)?.id ?? defaultGoal(goals, progress);
  const selectedTitle = goals.find((g) => g.id === selected)?.title;

  return (
    <View style={styles.card}>
      {goals.length > 1 ? (
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="공부할 목표">
          {goals.map((g) => {
            const on = g.id === selected;
            const p = progress?.find((x) => x.goalId === g.id);
            return (
              <Pressable
                key={g.id}
                onPress={() => setPicked(g.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipTitle, on && styles.chipTitleOn]}>{g.title}</Text>
                <Text style={[styles.chipSub, on && styles.chipTitleOn]}>{remainingLabel(p)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {selected ? (
        <Button title={`'${selectedTitle ?? ''}' 공부 시작 (전투 개시)`} onPress={() => onStart(selected)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 10 },
  studying: { fontWeight: '800', fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#8886' },
  chipOn: { backgroundColor: '#1f1a2e', borderColor: '#fcd34d' },
  chipTitle: { fontWeight: '700' },
  chipTitleOn: { color: '#fcd34d' },
  chipSub: { fontSize: 12, color: '#888' },
});
