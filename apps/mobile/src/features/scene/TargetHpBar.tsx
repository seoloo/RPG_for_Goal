import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import type { TargetHp } from './sceneTarget';

/**
 * Enemy HP bar above the target. The red fill drops at once and a pale
 * "damage trail" follows, like in action games. Width cannot use the native
 * driver, which is fine: it only moves when the server credits a minute.
 */
export function TargetHpBar({ hp, color, raging }: { hp: TargetHp; color: string; raging: boolean }) {
  const ratio = hp.max > 0 ? Math.max(0, Math.min(1, hp.value / hp.max)) : 0;
  const fill = useRef(new Animated.Value(ratio)).current;
  const trail = useRef(new Animated.Value(ratio)).current;

  const shown = useRef(ratio);
  useEffect(() => {
    const healed = ratio > shown.current;
    shown.current = ratio;
    if (healed) {
      fill.setValue(ratio);
      trail.setValue(ratio);
      return;
    }
    Animated.timing(fill, { toValue: ratio, duration: 180, useNativeDriver: false }).start();
    Animated.sequence([
      Animated.delay(350),
      Animated.timing(trail, { toValue: ratio, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]).start();
  }, [ratio, fill, trail]);

  const pct = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.root} pointerEvents="none">
      <View style={[styles.track, raging ? styles.trackRage : null]}>
        <Animated.View style={[styles.trail, { width: pct(trail) }]} />
        <Animated.View style={[styles.fill, { width: pct(fill), backgroundColor: color }]} />
        <View style={styles.shine} />
      </View>
      <Text style={styles.label}>{hp.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 1 },
  track: {
    width: '78%',
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#000a',
    backgroundColor: '#0008',
    overflow: 'hidden',
  },
  trackRage: { borderColor: '#f87171' },
  trail: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#fde68a' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  shine: { position: 'absolute', left: 0, right: 0, top: 0, height: 3, backgroundColor: '#ffffff40' },
  label: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowRadius: 3,
  },
});
