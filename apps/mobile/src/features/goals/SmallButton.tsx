import { Pressable, StyleSheet, Text } from 'react-native';

/** The plain buttons of a goal card. */
export function SmallButton({
  label,
  onPress,
  primary,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.button, primary && styles.buttonPrimary, danger && styles.buttonDanger, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, (primary || danger) && styles.buttonTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: '#8886' },
  buttonPrimary: { backgroundColor: '#2a7', borderColor: '#2a7' },
  buttonDanger: { backgroundColor: '#c44', borderColor: '#c44' },
  buttonText: { fontWeight: '600' },
  buttonTextOn: { color: '#fff' },
  disabled: { opacity: 0.5 },
});
