import { Pressable, StyleSheet, Text, View } from 'react-native';
import { POWER_SAVE_CHOICES, powerSaveLabel, setPowerSaveDelay, usePowerSaveDelay } from './powerSetting';

/** Settings card: when the study screen dims on its own (per device). */
export function PowerSaveCard() {
  const delay = usePowerSaveDelay();
  return (
    <View style={styles.card}>
      <Text style={styles.title}>자동 절전</Text>
      <Text style={styles.muted}>
        {delay === null
          ? '공부 중 화면이 저절로 어두워지지 않아요. 전투 화면 오른쪽 아래 🌙 버튼을 누를 때만 절전합니다.'
          : `공부 중 ${powerSaveLabel(delay)} 동안 화면을 만지지 않으면 검은 절전 화면으로 바뀌어요. 🌙 버튼으로 바로 켤 수도 있어요.`}
      </Text>
      <View style={styles.row}>
        {POWER_SAVE_CHOICES.map((c) => {
          const on = c === delay;
          return (
            <Pressable
              key={c ?? 'off'}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setPowerSaveDelay(c)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{powerSaveLabel(c)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.7 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: '#8886' },
  chipOn: { backgroundColor: '#1f443b', borderColor: '#1f443b' },
  chipText: { fontWeight: '600' },
  chipTextOn: { color: '#fff' },
});
