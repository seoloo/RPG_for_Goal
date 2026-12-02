import { Button, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { BossStatus, Goal, GoalProgress } from '@rpg/api';
import { formatMinutes } from '@/lib/format';

function remainingLabel(p: GoalProgress | undefined, boss: BossStatus | undefined): string {
  const today = !p ? '' : p.remainingMinutes > 0 ? `${formatMinutes(p.remainingMinutes)} 남음` : '오늘 완료';
  if (!boss) return today;
  const dDay = boss.daysLeft > 0 ? `D-${boss.daysLeft}` : 'D-Day';
  return today ? `${today} · 보스 ${dDay}` : `보스 ${dDay}`;
}

interface Props {
  goals: Goal[];
  progress: GoalProgress[] | undefined;
  bosses: BossStatus[] | null;
  /** Goal of the running session, or null when idle. */
  activeGoalId: string | null;
  /** Goal picked while idle; its bosses are the ones shown in the arena. */
  selectedGoalId: string | null;
  onSelect: (goalId: string) => void;
  onStart: (goalId: string) => void;
  onEnd: () => void;
}

/** Pick which goal (and so which boss) to fight, then start / end the session. */
export function StudyControls({ goals, progress, bosses, activeGoalId, selectedGoalId, onSelect, onStart, onEnd }: Props) {
  if (goals.length === 0) return <Link href="/goals">목표를 먼저 만들어 주세요</Link>;

  if (activeGoalId) {
    const title = goals.find((g) => g.id === activeGoalId)?.title ?? '목표';
    return (
      <View style={styles.card}>
        <Text style={styles.studying}>'{title}' 공부 중</Text>
        <Text>화면을 잠그거나 앱을 벗어난 시간은 공부로 인정되지 않아요. 딴짓 앱을 열면 HP가 깎입니다.</Text>
        <Button title="공부 종료" onPress={onEnd} />
      </View>
    );
  }

  const selected = goals.find((g) => g.id === selectedGoalId)?.id;
  const selectedTitle = goals.find((g) => g.id === selected)?.title;

  return (
    <View style={styles.card}>
      {goals.length > 1 ? (
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="공격할 목표 보스">
          {goals.map((g) => {
            const on = g.id === selected;
            const p = progress?.find((x) => x.goalId === g.id);
            const boss = bosses?.find((b) => b.goalId === g.id && b.status === 'active');
            return (
              <Pressable
                key={g.id}
                onPress={() => onSelect(g.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipTitle, on && styles.chipTitleOn]}>{g.title}</Text>
                <Text style={[styles.chipSub, on && styles.chipTitleOn]}>{remainingLabel(p, boss)}</Text>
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
