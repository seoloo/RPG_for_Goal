import { Pressable, StyleSheet, Text, View } from 'react-native';
import { targetOptions } from '@rpg/core';
import { formatMinutes } from '@/lib/format';

const CHOICES = targetOptions().slice(0, 12); // 30 minutes .. 6 hours

/** Daily time in 30-minute blocks. */
export function TargetPicker({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="하루 목표 시간">
      {CHOICES.map((m) => {
        const on = m === value;
        return (
          <Pressable
            key={m}
            onPress={() => onChange(m)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{formatMinutes(m)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#8885' },
  chipOn: { backgroundColor: '#2a7', borderColor: '#2a7' },
  text: { fontSize: 13 },
  textOn: { color: '#fff', fontWeight: '700' },
});
