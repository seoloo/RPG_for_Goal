import { Animated, Image, StyleSheet } from 'react-native';
import { FX } from '@/features/art/images';
import { LoopView, bobLoop, pulseLoop } from '@/features/scene/LoopView';
import { LordAuraBack, LordAuraFront } from './LordAura';
import type { Foe } from './raidModel';

const BOB_REST = bobLoop(7, 3000);
const BOB_FIGHT = bobLoop(5, 1500);
const RAGE = pulseLoop(0, 0.45, 1400);

const SLASH_ANGLES = ['-20deg', '35deg', '-70deg'] as const;

/**
 * The exam lord's art faces right; every other foe faces left, toward the hero.
 * Mirrored so the lord faces the hero too.
 */
const isLord = (foe: Foe) => foe.kind === 'raid';

/** Box the boss stands in (shared with BossArena's layout). */
export const BOSS_BOX = { position: 'absolute', left: '40%', top: '30%', width: '44%', height: '40%' } as const;
/** The exam lord stands taller and wider than the daily bosses. */
const LORD_BOX = { position: 'absolute', left: '37%', top: '20%', width: '58%', height: '52%' } as const;

/** The boss with its hit overlays: white flash, rage glow, slash arcs and a spark. */
export function BossFigure({
  foe,
  enter,
  x,
  white,
  slashes,
  spark,
  fighting,
  running,
}: {
  foe: Foe;
  /** 0 → 1 entrance */
  enter: Animated.Value;
  x: Animated.Value;
  white: Animated.Value;
  slashes: readonly Animated.Value[];
  spark: Animated.Value;
  fighting: boolean;
  /** ambient motion (bob, rage glow) plays */
  running: boolean;
}) {
  const fade = (v: Animated.Value) => v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] });
  const lord = isLord(foe);
  const flip = lord ? styles.mirror : null;
  return (
    <LoopView loop={fighting ? BOB_FIGHT : BOB_REST} running={running} style={lord ? LORD_BOX : BOSS_BOX}>
      <Animated.View
        style={[
          styles.fill,
          {
            opacity: foe.hp > 0 ? enter : 0.4,
            transform: [
              { translateX: Animated.add(x, enter.interpolate({ inputRange: [0, 1], outputRange: [120, 0] })) },
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: lord ? [1.8, 1] : [1.4, 1] }) },
            ],
          },
        ]}
      >
        {lord ? <LordAuraBack image={foe.image} mirror enraged={foe.enraged} running={running} /> : null}
        <Image source={foe.image} style={[styles.fill, flip]} resizeMode="contain" accessibilityLabel={foe.name} />
        {foe.enraged ? (
          <LoopView loop={RAGE} running={running} style={styles.overlay}>
            <Image source={foe.image} style={[styles.fill, flip, { tintColor: '#dc2626' }]} resizeMode="contain" />
          </LoopView>
        ) : null}
        <Animated.Image
          source={foe.image}
          style={[styles.overlay, flip, { tintColor: '#fff', opacity: Animated.multiply(white, 0.8) }]}
          resizeMode="contain"
        />
        {lord ? <LordAuraFront enraged={foe.enraged} running={running} /> : null}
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
    </LoopView>
  );
}

/** The beaten foe is flung up and away, flashing white. */
export function FallingFoe({ foe, t }: { foe: Foe; t: Animated.Value }) {
  const lord = isLord(foe);
  const flip = lord ? styles.mirror : null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        lord ? LORD_BOX : BOSS_BOX,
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
      <Image source={foe.image} style={[styles.fill, flip]} resizeMode="contain" />
      <Animated.Image
        source={foe.image}
        style={[
          styles.overlay,
          flip,
          { tintColor: '#fff', opacity: t.interpolate({ inputRange: [0, 0.35], outputRange: [0.9, 0], extrapolate: 'clamp' }) },
        ]}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  mirror: { transform: [{ scaleX: -1 }] },
  overlay: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  slash: { position: 'absolute', left: '5%', top: '5%', width: '90%', height: '90%' },
  spark: { position: 'absolute', left: '22%', top: '18%', width: '56%', height: '56%', tintColor: '#fde047' },
});
