import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { C, outlined, titled } from './theme';

export type ButtonTone = 'green' | 'yellow' | 'blue' | 'red' | 'plain';

const FILL: Readonly<Record<ButtonTone, { bg: string; base: string }>> = {
  green: { bg: C.greenBtn, base: '#3e5230' },
  yellow: { bg: C.yellowBtn, base: '#6e5228' },
  blue: { bg: C.blueBtn, base: '#344a5c' },
  red: { bg: '#a5484c', base: '#5e2328' },
  plain: { bg: C.plate1, base: C.stroke },
};

/** Chunky game button in the bronze theme: muted fill, dark rim, a darker lip at the bottom. */
export function GameButton({
  label,
  sub,
  tone = 'plain',
  onPress,
  disabled,
  style,
}: {
  label: string;
  /** small second line ("시작") */
  sub?: string;
  tone?: ButtonTone;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fill = FILL[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sub ? `${label} ${sub}` : label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill.bg, borderBottomColor: fill.base },
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: C.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.9 },
  disabled: { opacity: 0.45 },
  label: { ...titled(14), lineHeight: 17, textAlign: 'center' },
  sub: { ...outlined(9.5, '700'), lineHeight: 11, textAlign: 'center' },
});
