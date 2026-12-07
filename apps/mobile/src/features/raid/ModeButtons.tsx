import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, G, outlined } from '@/features/theme/theme';

/** Bottom-right of the arena while studying: reading mode and power save. */
export function ModeButtons({ onRead, onPowerSave }: { onRead?: () => void; onPowerSave?: () => void }) {
  return (
    <View style={styles.row}>
      {onRead ? (
        <Pressable accessibilityRole="button" accessibilityLabel="독서 모드" onPress={onRead} style={styles.mode}>
          <Text style={styles.text}>📖 독서</Text>
        </Pressable>
      ) : null}
      {onPowerSave ? (
        <Pressable accessibilityRole="button" accessibilityLabel="절전 모드" onPress={onPowerSave} style={styles.mode}>
          <Text style={styles.text}>🌙 절전</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', right: G.edge, bottom: G.gap, flexDirection: 'row', gap: 6 },
  mode: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.gold2,
    backgroundColor: '#1d1628cc',
    justifyContent: 'center',
  },
  text: { ...outlined(12, '800'), color: C.text },
});
