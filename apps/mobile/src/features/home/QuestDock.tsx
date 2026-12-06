import { Image, StyleSheet, Text, View } from 'react-native';
import type { GoalProgress } from '@rpg/api';
import { FX } from '@/features/art/images';
import { TrailBar } from '@/features/raid/TrailBar';
import { C, G, frame, outlined } from '@/features/theme/theme';

/**
 * Today's quest for the focused goal, above the skill slots. `ratio` is the
 * live share done (the daily boss's drained HP), so it moves with the fight.
 */
export function QuestDock({ goal, ratio }: { goal: GoalProgress; ratio: number }) {
  const done = ratio >= 1;
  const studied = Math.min(goal.targetMinutes, Math.floor(ratio * goal.targetMinutes));
  return (
    <View style={styles.quest}>
      <View style={styles.body}>
        <Text style={styles.head} numberOfLines={1}>
          <Text style={styles.em}>[일일 퀘스트] </Text>
          {goal.title} 공부 {goal.targetMinutes}분
        </Text>
        <TrailBar ratio={ratio} color={C.green} height={8} trail={false} />
      </View>
      <View style={styles.reward}>
        <Image source={done ? FX.chestOpen : FX.chestClosed} style={styles.chest} resizeMode="contain" />
        <Text style={styles.rewardText}>{done ? '완료' : `${studied}/${goal.targetMinutes}분`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  quest: {
    ...frame,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: G.gap,
    paddingLeft: 10,
    paddingRight: 6,
  },
  body: { flex: 1, minWidth: 0, gap: 5 },
  head: { ...outlined(11.5), lineHeight: 13 },
  em: { color: C.accent },
  reward: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 2,
    paddingRight: 8,
    borderRadius: 7,
    backgroundColor: C.well,
    borderWidth: 1.5,
    borderColor: C.gold3,
  },
  chest: { width: 24, height: 24 },
  rewardText: { ...outlined(11), fontVariant: ['tabular-nums'] },
});
