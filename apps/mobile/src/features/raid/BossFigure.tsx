import { Animated, Image, StyleSheet } from 'react-native';
import { FX } from '@/features/art/images';
import type { Foe } from './raidModel';

const SLASH_ANGLES = ['-20deg', '35deg', '-70deg'] as const;

/** Box the boss stands in (shared with BossArena's layout). */
export const BOSS_BOX = { position: 'absolute', left: '36%', top: '33%', width: '58%', height: '40%' } as const;

/** The boss with its hit overlays: white flash, rage glow, slash arcs and a spark. */
export function BossFigure({
  foe,
  enter,
  x,
  bob,
  white,
  rage,
  slashes,
  spark,
}: {
  foe: Foe;
  /** 0 → 1 entrance */
  enter: Animated.Value;
  x: Animated.Value;
  bob: Animated.Value;
  white: Animated.Value;
  rage: Animated.Value;
  slashes: readonly Animated.Value[];
  spark: Animated.Value;
}) {
  const fade = (v: Animated.Value) => v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] });
  return (
    <Animated.View
      style={[
        BOSS_BOX,
        {
          opacity: foe.hp > 0 ? enter : 0.4,
          transform: [
            { translateX: Animated.add(x, enter.interpolate({ inputRange: [0, 1], outputRange: [120, 0] })) },
            { translateY: bob },
            { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) },
          ],
        },
      ]}
    >
      <Image source={foe.image} style={styles.fill} resizeMode="contain" accessibilityLabel={foe.name} />
      {foe.enraged ? (
        <Animated.Image
          source={foe.image}
          style={[styles.overlay, { tintColor: '#dc2626', opacity: Animated.multiply(rage, 0.45) }]}
          resizeMode="contain"
        />
      ) : null}
      <Animated.Image
        source={foe.image}
        style={[styles.overlay, { tintColor: '#fff', opacity: Animated.multiply(white, 0.8) }]}
        resizeMode="contain"
      />
      {slashes.map((s, i) => (
        <Animated.Image
          key={i}
          source={FX.slash}
          pointerEvents="none"
          style={[
            styles.slash,
            {
              opacity: fade(s),
              transform: [
                { scale: s.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.25] }) },
                { rotate: SLASH_ANGLES[i] ?? '0deg' },
              ],
            },
          ]}
          resizeMode="contain"
        />
      ))}
      <Animated.Image
        source={FX.hitSpark}
        pointerEvents="none"
        style={[
          styles.spark,
          { opacity: fade(spark), transform: [{ scale: spark.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] }) }] },
        ]}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

/** The beaten foe is flung up and away, flashing white. */
export function FallingFoe({ foe, t }: { foe: Foe; t: Animated.Value }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        BOSS_BOX,
        {
          opacity: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.8, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, 140] }) },
            { translateY: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, -120, -60] }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] }) },
          ],
        },
      ]}
    >
      <Image source={foe.image} style={styles.fill} resizeMode="contain" />
      <Animated.Image
        source={foe.image}
        style={[
          styles.overlay,
          { tintColor: '#fff', opacity: t.interpolate({ inputRange: [0, 0.35], outputRange: [0.9, 0], extrapolate: 'clamp' }) },
        ]}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  slash: { position: 'absolute', left: '5%', top: '5%', width: '90%', height: '90%' },
  spark: { position: 'absolute', left: '22%', top: '18%', width: '56%', height: '56%', tintColor: '#fde047' },
});
