import { StyleSheet, Text, View } from 'react-native';
import type { WeeklyReport } from '@rpg/api';
import { appKeyLabel, formatMinutes } from '@/lib/format';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function WeeklySummary({ report }: { report: WeeklyReport }) {
  return (
    <View style={styles.root}>
      <View style={styles.stats}>
        <Stat label="공부 시간" value={formatMinutes(report.totalStudiedMinutes)} />
        <Stat label="성공 / 실패" value={`${report.successDays} / ${report.failDays}일`} />
        <Stat label="얻은 XP" value={`+${report.xpGained.toLocaleString()}`} />
        <Stat label="HP 회복 / 손실" value={`+${report.hpGained} / -${report.hpLost}`} />
      </View>
      {report.deaths > 0 ? <Text style={styles.death}>이번 주 사망 {report.deaths}회</Text> : null}

      <Text style={styles.heading}>시간을 가장 많이 빼앗은 앱</Text>
      {report.topDistractions.length === 0 ? (
        <Text style={styles.muted}>기록된 딴짓이 없습니다.</Text>
      ) : (
        report.topDistractions.map((t, i) => (
          <View key={t.appKey} style={styles.row}>
            <Text style={styles.rank}>{i + 1}</Text>
            <Text style={styles.app}>{appKeyLabel(t.appKey)}</Text>
            <Text style={styles.num}>{formatMinutes(t.minutes)}</Text>
            <Text style={styles.num}>HP -{t.hpCharged}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { width: '48%', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#8884' },
  statValue: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 12, opacity: 0.7 },
  death: { fontWeight: '700' },
  heading: { fontSize: 16, fontWeight: '700', marginTop: 8 },
  muted: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  rank: { width: 18, fontWeight: '800' },
  app: { flex: 1 },
  num: { fontVariant: ['tabular-nums'], minWidth: 64, textAlign: 'right' },
});
