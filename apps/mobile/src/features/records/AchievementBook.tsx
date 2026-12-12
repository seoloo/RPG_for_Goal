import { StyleSheet, Text, View } from 'react-native';
import type { Achievement } from '@rpg/api';
import { formatDay } from '@/lib/format';
import { AchievementMedal } from './AchievementMedal';
import { progressText } from './achievementText';
import { useAchievements } from './useAchievements';

function AchievementRow({ a }: { a: Achievement }) {
  const earned = a.earnedOn !== null;
  const ratio = Math.max(0, Math.min(1, a.value / a.threshold));
  return (
    <View style={[styles.row, earned ? styles.rowEarned : null]}>
      <AchievementMedal metric={a.metric} earned={earned} />
      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, earned ? null : styles.dim]} numberOfLines={1}>
            {a.name}
          </Text>
          {a.isNew ? <Text style={styles.newTag}>NEW</Text> : null}
        </View>
        <Text style={styles.description}>{a.description}</Text>
        {earned && a.earnedOn ? (
          <Text style={styles.earned}>{formatDay(a.earnedOn)} 달성</Text>
        ) : (
          <View style={styles.progress}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
            </View>
            <Text style={styles.progressText}>{progressText(a)}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** Every badge: earned ones with their day, the rest with how far along they are. */
export function AchievementBook() {
  const { achievements, error } = useAchievements();
  return <AchievementList achievements={achievements} error={error} />;
}

export function AchievementList({ achievements, error }: { achievements: Achievement[] | null; error: string | null }) {
  if (!achievements) return <Text>{error ?? '불러오는 중...'}</Text>;
  const earned = achievements.filter((a) => a.earnedOn !== null).length;
  return (
    <View style={styles.root}>
      <Text style={styles.summary}>
        업적 {earned} / {achievements.length} · 기록만 남고 보상은 없어요
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {achievements.map((a) => (
        <AchievementRow key={a.id} a={a} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  summary: { fontWeight: '600' },
  error: { color: '#d33' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#cfc4b2',
    backgroundColor: '#f3eee6',
  },
  rowEarned: { borderColor: '#a8875a', backgroundColor: '#fbf5e8' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 15, fontWeight: '800' },
  dim: { opacity: 0.55 },
  newTag: {
    fontSize: 10,
    fontWeight: '900',
    color: '#fff8e8',
    backgroundColor: '#c9575b',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
    overflow: 'hidden',
  },
  description: { fontSize: 12, opacity: 0.7 },
  earned: { fontSize: 12, fontWeight: '700', color: '#8a6420' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#0000001a', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: '#a8875a' },
  progressText: { fontSize: 11, opacity: 0.7, fontVariant: ['tabular-nums'] },
});
