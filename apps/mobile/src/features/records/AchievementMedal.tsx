import { StyleSheet, Text, View } from 'react-native';
import type { AchievementMetric } from '@rpg/api';
import { METRIC_LOOK } from './achievementText';

/** A round medal: the family's mark on its colour, grey while not earned. */
export function AchievementMedal({ metric, earned, size = 44 }: { metric: AchievementMetric; earned: boolean; size?: number }) {
  const look = METRIC_LOOK[metric];
  return (
    <View
      style={[
        styles.medal,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: earned ? look.color : '#d6cdbd',
          borderColor: earned ? '#e2c27e' : '#b9b0a2',
        },
      ]}
    >
      {/* U+FE0E asks for the plain text glyph, never a colour emoji */}
      <Text style={[styles.mark, { fontSize: size * 0.45, color: earned ? '#fff8e8' : '#9a9184' }]}>{`${look.mark}︎`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  medal: { alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  mark: { fontWeight: '900' },
});
