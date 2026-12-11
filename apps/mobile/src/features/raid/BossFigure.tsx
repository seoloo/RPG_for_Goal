import { Animated, Image, StyleSheet } from 'react-native';
import { FX } from '@/features/art/images';
import { LoopView, bobLoop, pulseLoop } from '@/features/scene/LoopView';
import { LordAuraBack, LordAuraFront } from './LordAura';
import type { Foe } from './raidModel';

const BOB_REST = bobLoop(7, 3000);
const BOB_FIGHT = bobLoop(5, 1500);
const RAGE = pulseLoop(0, 0.45, 1400);

const SLASH_ANGLES = ['-20deg', '35deg', '-70deg'] as const;

/** The exam lord (raid boss, also the reading foe) stands bigger, with regalia behind and in front of him. */
const isLord = (foe: Foe) => foe.kind === 'raid' || foe.kind === 'reading';

/** Box the boss stands in: centred at 63% of the width, feet at 86% of the height. */
const BOX = { centerX: 63, bottom: 86, width: 52, height: 48 } as const;

/** The standard boss box, scaled by the foe's size with its feet kept on the ground. */
function bossBox(size: number) {
  const pct = (n: number) => `${Math.round(n * 10) / 10}%` as const;
  return {
    position: 'absolute',
    left: pct(BOX.centerX - (BOX.width * size) / 2),
    top: pct(BOX.bottom - BOX.height * size),
    width: pct(BOX.width * size),
    height: pct(BOX.height * size),
  } as const;
}
/** The exam lord stands taller and wider than the daily bosses. */
const LORD_BOX = { position: 'absolute', left: '32%', top: '27%', width: '64%', height: '59%' } as const;

/** The boss with its hit overlays: white flash, rage glow, slash arcs and a spark. */
export function BossFigure({
  foe,
  enter,
  x,
  white,
  recoil,
  lift,
  slashes,
  skillSlashes,
  skillTint,
  spark,
  fighting,
  running,
}: {
  foe: Foe;
  /** 0 → 1 entrance */
  enter: Animated.Value;
  x: Animated.Value;
  white: Animated.Value;
  /** 0 at rest, about 1 right after a blow */
  recoil: Animated.Value;
  /** 0 on the ground, 1 knocked up */
  lift: Animated.Value;
  slashes: readonly Animated.Value[];
  /** skill arcs, tinted with the skill colour */
  skillSlashes: readonly Animated.Value[];
  skillTint: string;
  spark: Animated.Value;
  fighting: boolean;
  /** ambient motion (bob, rage glow) plays */
  running: boolean;
}) {
  const fade = (v: Animated.Value) => v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] });
  const lord = isLord(foe);
  return (
    <LoopView loop={fighting ? BOB_FIGHT : BOB_REST} running={running} style={lord ? LORD_BOX : bossBox(foe.size)}>
      <Animated.View
        style={[
          styles.fill,
          {
            opacity: foe.hp > 0 ? enter : 0.4,
            transform: [
              { translateX: Animated.add(x, enter.interpolate({ inputRange: [0, 1], outputRange: [120, 0] })) },
              // squashed down onto its feet and tipped away from the hero
              { translateY: Animated.add(Animated.multiply(recoil, 8), Animated.multiply(lift, -26)) },
              { rotate: recoil.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-5deg', '0deg', '5deg'] }) },
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: lord ? [1.8, 1] : [1.4, 1] }) },
              { scaleX: Animated.add(1, Animated.multiply(recoil, 0.08)) },
              { scaleY: Animated.subtract(1, Animated.multiply(recoil, 0.1)) },
            ],
          },
        ]}
      >
        {lord ? <LordAuraBack image={foe.image} enraged={foe.enraged} running={running} /> : null}
        <Image source={foe.image} style={styles.fill} resizeMode="contain" accessibilityLabel={foe.name} />
        {/* the lord's enraged art is already red; a red wash would hide its detail */}
        {foe.enraged && !lord ? (
          <LoopView loop={RAGE} running={running} style={styles.overlay}>
            <Image source={foe.image} style={[styles.fill, { tintColor: '#dc2626' }]} resizeMode="contain" />
          </LoopView>
        ) : null}
        <Animated.Image
          source={foe.image}
          style={[styles.overlay, { tintColor: '#fff', opacity: Animated.multiply(white, 0.45) }]}
          resizeMode="contain"
        />
        {lord ? <LordAuraFront enraged={foe.enraged} running={running} /> : null}
        {[...slashes, ...skillSlashes].map((s, i) => (
          <Animated.Image
            key={i}
            source={FX.slash}
            pointerEvents="none"
            style={[
              styles.slash,
              i >= slashes.length ? { tintColor: skillTint } : null,
              {
                opacity: fade(s),
                transform: [
                  { scale: s.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.25] }) },
                  { rotate: SLASH_ANGLES[i % SLASH_ANGLES.length] ?? '0deg' },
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
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        lord ? LORD_BOX : bossBox(foe.size),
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
