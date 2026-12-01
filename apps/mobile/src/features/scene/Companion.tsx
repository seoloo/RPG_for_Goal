import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, type ViewStyle } from 'react-native';
import { RARITY_COLOR } from '@/features/art/images';
import type { Companion as CompanionInfo } from '@/features/collection/companion';
import { LoopView, bobLoop, pulseLoop, type LoopSpec } from './LoopView';
import { hop } from './motion';

const DRIFT: LoopSpec = {
  frames: [
    [0, { translateX: 0 }],
    [0.25, { translateX: 10 }],
    [0.75, { translateX: -10 }],
    [1, { translateX: 0 }],
  ],
  ms: 9200,
};
const BOB_REST = bobLoop(7, 2100);
const BOB_FIGHT = bobLoop(5, 1300);
const GLOW = pulseLoop(0.12, 0.32, 2600);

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
    <LoopView loop={DRIFT} running={running} style={[styles.root, style]}>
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
          <Image source={companion.image} style={styles.fill} resizeMode="contain" accessibilityLabel={`동료 ${companion.name}`} />
        </Animated.View>
      </LoopView>
    </LoopView>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', width: 56, height: 56 },
  fill: { width: '100%', height: '100%' },
  glow: { position: 'absolute', left: 6, top: 6, width: 44, height: 44, borderRadius: 22 },
});
