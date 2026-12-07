import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, type ViewStyle } from 'react-native';
import { RARITY_COLOR } from '@/features/art/images';
import type { Companion as CompanionInfo } from '@/features/collection/companion';
import { LoopView, bobLoop, pulseLoop, type LoopSpec } from './LoopView';
import { dash, hop } from './motion';

/** Resting: a lazy, looping flight around its spot; each pet on its own rhythm. */
function wander(index: number): LoopSpec {
  return {
    frames: [
      [0, { translateX: 0, translateY: 0, rotate: 0 }],
      [0.2, { translateX: 18, translateY: -10, rotate: 8 }],
      [0.4, { translateX: 28, translateY: 4, rotate: -4 }],
      [0.6, { translateX: 10, translateY: -16, rotate: 6 }],
      [0.8, { translateX: -6, translateY: -4, rotate: -7 }],
      [1, { translateX: 0, translateY: 0, rotate: 0 }],
    ],
    ms: 6800 + index * 1300,
    delayMs: index * 700,
  };
}

const BOB_REST = bobLoop(7, 2100);
const BOB_FIGHT = bobLoop(5, 1300);
const GLOW = pulseLoop(0.12, 0.32, 2600);

/** How far a pet dashes toward the boss, px. */
const DASH_DISTANCE = 120;

/**
 * The pet floating beside the character. It flies loops around its spot,
 * dashes at the boss on every strike (the raid director times them and adds
 * the hit effects) and jumps for joy whenever a monster falls.
 */
export function Companion({
  companion,
  fighting,
  kills,
  strikes,
  running,
  index,
  style,
}: {
  companion: CompanionInfo;
  fighting: boolean;
  kills: number;
  /** attacks so far in this fight: each new one sends the pet dashing at the boss */
  strikes: number;
  running: boolean;
  /** place in the party: sets each pet's own rhythm */
  index: number;
  /** where it floats (left/top in the parent) */
  style: Pick<ViewStyle, 'left' | 'top'>;
}) {
  const jumpY = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const dashX = useRef(new Animated.Value(0)).current;
  const dashY = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;

  const lastStrikes = useRef(strikes);
  useEffect(() => {
    if (strikes > lastStrikes.current) dash(dashX, dashY, tilt, DASH_DISTANCE);
    lastStrikes.current = strikes;
  }, [strikes, dashX, dashY, tilt]);

  // Celebrate each defeated monster.
  const lastKills = useRef(kills);
  useEffect(() => {
    if (kills > lastKills.current) hop(jumpY, squash, 26);
    lastKills.current = kills;
  }, [kills, jumpY, squash]);

  const color = RARITY_COLOR[companion.rarity];
  return (
    <LoopView loop={wander(index)} running={running} style={[styles.root, style]}>
      <LoopView loop={fighting ? BOB_FIGHT : BOB_REST} running={running} style={styles.fill}>
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [
                { translateX: dashX },
                { translateY: Animated.add(jumpY, dashY) },
                { rotate: tilt.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-12deg', '0deg', '16deg'] }) },
                { scaleX: Animated.add(1, Animated.multiply(squash, 0.12)) },
                { scaleY: Animated.subtract(1, Animated.multiply(squash, 0.12)) },
              ],
            },
          ]}
        >
          <LoopView loop={GLOW} running={running} style={[styles.glow, { backgroundColor: color }]} />
          <Image
            source={companion.image}
            style={[styles.fill, companion.facesLeft ? styles.mirror : null]}
            resizeMode="contain"
            accessibilityLabel={`동료 ${companion.name}`}
          />
        </Animated.View>
      </LoopView>
    </LoopView>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', width: 56, height: 56 },
  fill: { width: '100%', height: '100%' },
  mirror: { transform: [{ scaleX: -1 }] },
  glow: { position: 'absolute', left: 6, top: 6, width: 44, height: 44, borderRadius: 22 },
});
