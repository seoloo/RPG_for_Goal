import { StyleSheet, Text, View } from 'react-native';

export function StatBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <View style={styles.root}>
      <View style={styles.labels}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>
          {value} / {max}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 2 },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontWeight: '700', fontSize: 12 },
  value: { fontSize: 12, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: '#8883', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
