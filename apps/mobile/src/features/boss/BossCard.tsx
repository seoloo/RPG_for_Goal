import { Image, StyleSheet, Text, View } from 'react-native';
import type { BossStatus } from '@rpg/api';
import { BOSS, BOSS_ENRAGED } from '@/features/art/images';
import { StatBar } from '@/features/character/StatBar';
import { formatDay, formatMinutes } from '@/lib/format';

function dDay(daysLeft: number): string {
  if (daysLeft > 0) return `D-${daysLeft}`;
  return daysLeft === 0 ? 'D-Day' : `D+${-daysLeft}`;
}

/** Boss HP = planned study hours left. Damage is computed by the server. */
export function BossCard({ boss, compact = false }: { boss: BossStatus; compact?: boolean }) {
  const hoursLeft = Math.max(0, Math.ceil((boss.totalMinutes - boss.damageMinutes) / 60));
  const hoursTotal = Math.round(boss.totalMinutes / 60);
  const raging = boss.status === 'active' && boss.enraged;

  return (
    <View style={[styles.card, raging ? styles.cardRage : null]}>
      <Image
        source={raging ? BOSS_ENRAGED : BOSS}
        style={[compact ? styles.imageSmall : styles.image, boss.status === 'fled' ? styles.faded : null]}
        resizeMode="contain"
        accessibilityLabel={raging ? '분노한 시험의 군주' : '시험의 군주'}
      />
      <View style={styles.body}>
        <Text style={styles.title}>
          시험의 군주 · {boss.title} <Text style={styles.dday}>{dDay(boss.daysLeft)}</Text>
        </Text>

        {boss.status === 'active' ? (
          <>
            <StatBar label="보스 HP (남은 시간)" value={hoursLeft} max={hoursTotal} color="#7c3aed" />
            {hoursLeft === 0 ? (
              <Text style={styles.win}>
                계획 시간을 채웠어요. 공부는 계속 이어지고, 목표를 "합격·달성"으로 끝내면 클리어됩니다.
                {boss.rewardXp > 0 ? ' (처치 보상은 이미 받았어요)' : ''}
              </Text>
            ) : null}
            {raging ? (
              <Text style={styles.rage}>⚠ 보스 분노: 시험이 가까운데 진도가 늦습니다.</Text>
            ) : null}
          </>
        ) : boss.status === 'defeated' ? (
          <Text style={styles.win}>✓ 처치 완료 · XP +{boss.rewardXp.toLocaleString()} · 에픽 이상 수집품 획득</Text>
        ) : (
          <Text style={styles.muted}>✗ 시험일까지 쓰러뜨리지 못해 보스가 도주했습니다.</Text>
        )}

        {!compact ? (
          <Text style={styles.muted}>
            {formatDay(boss.deadline)}까지 {formatMinutes(boss.totalMinutes)} · 지금까지 {formatMinutes(boss.damageMinutes)}
          </Text>
        ) : null}
        {!compact && boss.pending ? (
          <Text style={styles.muted}>
            {formatDay(boss.pending.effectiveFrom)}부터: {formatDay(boss.pending.deadline)}까지{' '}
            {formatMinutes(boss.pending.totalMinutes)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#8884' },
  cardRage: { borderColor: '#e5484d', borderWidth: 2 },
  image: { width: 120, height: 120 },
  imageSmall: { width: 72, height: 72 },
  faded: { opacity: 0.35 },
  body: { flex: 1, gap: 6 },
  title: { fontWeight: '700' },
  dday: { fontWeight: '800' },
  win: { fontWeight: '600', color: '#16a34a' },
  rage: { fontWeight: '700', color: '#e5484d' },
  muted: { opacity: 0.7, fontSize: 13 },
});
