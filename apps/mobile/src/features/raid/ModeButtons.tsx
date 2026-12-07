import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, G, outlined } from '@/features/theme/theme';

export interface Modes {
  /** reading mode is running */
  reading: boolean;
  /** reading can start (not studying, not busy) */
  canRead: boolean;
  /** starts reading, or ends it while reading */
  onRead: () => void;
  /** power save has something to keep running (a study session or a reading) */
  canSleep: boolean;
  onPowerSave: () => void;
}

/** Bottom-right of the arena, always there: power save, then reading mode. */
export function ModeButtons({ reading, canRead, onRead, canSleep, onPowerSave }: Modes) {
  const readOn = reading || canRead;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="절전 모드"
        accessibilityState={{ disabled: !canSleep }}
        disabled={!canSleep}
        onPress={onPowerSave}
        style={[styles.mode, canSleep ? null : styles.off]}
      >
        <Text style={styles.text}>🌙 절전</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={reading ? '독서 끝' : '독서 모드'}
        accessibilityState={{ disabled: !readOn }}
        disabled={!readOn}
        onPress={onRead}
        style={[styles.mode, reading ? styles.on : null, readOn ? null : styles.off]}
      >
        <Text style={styles.text}>{reading ? '📖 독서 끝' : '📖 독서'}</Text>
      </Pressable>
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
  on: { borderColor: C.blue, backgroundColor: '#1f3346dd' },
  off: { opacity: 0.4 },
  text: { ...outlined(12, '800'), color: C.text },
});
