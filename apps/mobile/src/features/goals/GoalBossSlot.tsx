import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BossStatus, Goal } from '@rpg/api';
import { BossCard } from '@/features/boss/BossCard';
import { BossPlanEditor } from '@/features/boss/BossPlanEditor';
import { BossPlanForm } from '@/features/boss/BossPlanForm';

/**
 * The exam boss inside a goal card: its card and "계획·이름 변경" while it
 * runs, its result once beaten or fled, or a summon form for a goal that has
 * none yet.
 */
export function GoalBossSlot({
  goal,
  boss,
  onChanged,
}: {
  goal: Goal;
  boss: BossStatus | null;
  onChanged: () => void;
}) {
  const [summoning, setSummoning] = useState(false);

  if (boss) {
    return (
      <View style={styles.root}>
        <BossCard boss={boss} compact />
        {boss.status === 'active' ? <BossPlanEditor boss={boss} onSaved={onChanged} /> : null}
      </View>
    );
  }
  if (goal.closedFrom !== null) return null;
  if (!summoning) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setSummoning(true)} style={styles.summon}>
        <Text style={styles.summonText}>시험일이 있나요? 시험의 군주 소환 ›</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.root}>
      <BossPlanForm goalId={goal.id} initialDeadline={goal.targetDate} onSaved={onChanged} />
      <Pressable accessibilityRole="button" onPress={() => setSummoning(false)}>
        <Text style={styles.cancel}>닫기</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  summon: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#7c3aed14' },
  summonText: { fontWeight: '700', color: '#6d28d9' },
  cancel: { opacity: 0.6, fontWeight: '600' },
});
