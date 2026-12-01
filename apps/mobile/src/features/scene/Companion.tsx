import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, type ViewStyle } from 'react-native';
import { RARITY_COLOR } from '@/features/art/images';
import type { Companion as CompanionInfo } from '@/features/collection/companion';
import { NATIVE, hop, useBreathing, usePulse } from './motion';

/**
 * The pet floating beside the character. It drifts lazily while resting,
 * bobs faster in battle and jumps for joy whenever a monster falls.
 */
export function Companion({
  companion,
  fighting,
  kills,
  running,
  style,
}: {
  companion: CompanionInfo;
  fighting: boolean;
  kills: number;
  running: boolean;
  /** where it floats (left/top in the parent) */
  style: Pick<ViewStyle, 'left' | 'top'>;
}) {
  const bob = useBreathing(fighting ? 5 : 7, fighting ? 1300 : 2100, running);
  const glow = usePulse(2600, running);
  const drift = useRef(new Animated.Value(0)).current;
  const jumpY = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!running) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 2300, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(drift, { toValue: -1, duration: 4600, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(drift, { toValue: 0, duration: 2300, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, running]);

  // Celebrate each defeated monster.
  const lastKills = useRef(kills);
  useEffect(() => {
    if (kills > lastKills.current) hop(jumpY, squash, 26);
    lastKills.current = kills;
  }, [kills, jumpY, squash]);

  const color = RARITY_COLOR[companion.rarity];
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.root,
        style,
        {
          transform: [
            { translateX: Animated.multiply(drift, 10) },
            { translateY: Animated.add(bob, jumpY) },
            { scaleX: Animated.add(1, Animated.multiply(squash, 0.12)) },
            { scaleY: Animated.subtract(1, Animated.multiply(squash, 0.12)) },
          ],
        },
      ]}
    >
      <Animated.View
        style={[styles.glow, { backgroundColor: color, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.32] }) }]}
      />
      <Image source={companion.image} style={styles.image} resizeMode="contain" accessibilityLabel={`동료 ${companion.name}`} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', width: 56, height: 56 },
  glow: { position: 'absolute', left: 6, top: 6, width: 44, height: 44, borderRadius: 22 },
  image: { width: '100%', height: '100%' },
});
