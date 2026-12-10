import { Animated, Image, StyleSheet, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { LoopView, bobLoop } from '@/features/scene/LoopView';
import type { useHeroIdle } from '@/features/scene/useHeroIdle';
import type { HeroMotion } from './heroAttack';

const BOB_REST = bobLoop(4, 2400);
const BOB_FIGHT = bobLoop(3, 1200);

/** Afterimages: how far along the hero's path each one trails, and how solid it is. */
const GHOSTS = [
  { at: 0.4, opacity: 0.2 },
  { at: 0.7, opacity: 0.4 },
] as const;

/** The hero with its afterimages and the red wash when hurt. */
export function HeroFigure({
  image,
  motion,
  idle,
  fighting,
  running,
  style,
}: {
  image: ImageSourcePropType;
  motion: HeroMotion;
  idle: ReturnType<typeof useHeroIdle>;
  fighting: boolean;
  running: boolean;
  style: StyleProp<ViewStyle>;
}) {
  const rotate = Animated.add(motion.lean, motion.castLean).interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-8deg', '0deg', '10deg'],
  });
  const scaleX = Animated.multiply(idle.scaleX, Animated.add(1, Animated.multiply(motion.stretch, 0.16)));
  const scaleY = Animated.multiply(idle.scaleY, Animated.subtract(1, Animated.multiply(motion.stretch, 0.12)));

  return (
    <LoopView loop={fighting ? BOB_FIGHT : BOB_REST} running={running} style={style}>
      {GHOSTS.map((g) => (
        <Animated.Image
          key={g.at}
          source={image}
          style={[
            styles.overlay,
            {
              opacity: Animated.multiply(motion.trail, g.opacity),
              transform: [
                { translateX: Animated.multiply(motion.x, g.at) },
                { translateY: Animated.multiply(motion.y, g.at) },
                { rotate },
              ],
            },
          ]}
          resizeMode="contain"
        />
      ))}
      <Animated.View
        style={[
          styles.fill,
          {
            transform: [
              { translateX: Animated.add(motion.x, motion.castX) },
              { translateY: Animated.add(motion.y, idle.y) },
              { rotate },
              { scaleX },
              { scaleY },
            ],
          },
        ]}
      >
        <Image source={image} style={styles.fill} resizeMode="contain" accessibilityLabel="내 캐릭터" />
        <Animated.Image
          source={image}
          style={[styles.overlay, { tintColor: '#ef4444', opacity: Animated.multiply(motion.hurt, 0.7) }]}
          resizeMode="contain"
        />
      </Animated.View>
    </LoopView>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
});
