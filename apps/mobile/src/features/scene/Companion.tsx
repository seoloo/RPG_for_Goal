import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, type ViewStyle } from 'react-native';
import { RARITY_COLOR } from '@/features/art/images';
import type { Companion as CompanionInfo } from '@/features/collection/companion';
import { LoopView, bobLoop, pulseLoop, type LoopSpec } from './LoopView';
import { hop } from './motion';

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

/** In battle: a short wind-up, a dash at the boss and a glide back, staggered per pet. */
function charge(index: number): LoopSpec {
  return {
    frames: [
      [0, { translateX: 0, translateY: 0, scale: 1, rotate: 0 }],
      [0.5, { translateX: 0, translateY: 0, scale: 1, rotate: 0 }],
      [0.58, { translateX: -10, translateY: 3, scale: 0.92, rotate: -10 }],
      [0.68, { translateX: 120, translateY: -26, scale: 1.12, rotate: 14 }],
      [0.76, { translateX: 104, translateY: -12, scale: 1, rotate: 4 }],
      [0.94, { translateX: 0, translateY: 0, scale: 1, rotate: 0 }],
      [1, { translateX: 0, translateY: 0, scale: 1, rotate: 0 }],
    ],
    ms: 3600 + index * 500,
    delayMs: index * 1100,
  };
}

const BOB_REST = bobLoop(7, 2100);
const BOB_FIGHT = bobLoop(5, 1300);
const GLOW = pulseLoop(0.12, 0.32, 2600);

/**
 * The pet floating beside the character. It flies loops around its spot while
 * resting, dashes at the boss in battle and jumps for joy whenever a monster
 * falls.
 */
export function Companion({
  companion,
  fighting,
  kills,
  running,
  index,
  style,
}: {
  companion: CompanionInfo;
  fighting: boolean;
  kills: number;
  running: boolean;
  /** place in the party: sets each pet's own rhythm */
  index: number;
  /** where it floats (left/top in the parent) */
  style: Pick<ViewStyle, 'left' | 'top'>;
}) {
  const jumpY = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;

  // Celebrate each defeated monster.
  const lastKills = useRef(kills);
  useEffect(() => {
    if (kills > lastKills.current) hop(jumpY, squash, 26);
    lastKills.current = kills;
  }, [kills, jumpY, squash]);

  const color = RARITY_COLOR[companion.rarity];
  return (
    <LoopView loop={fighting ? charge(index) : wander(index)} running={running} style={[styles.root, style]}>
      <LoopView loop={fighting ? BOB_FIGHT : BOB_REST} running={running} style={styles.fill}>
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [
                { translateY: jumpY },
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
