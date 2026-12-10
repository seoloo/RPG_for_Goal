import { useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { NATIVE } from '@/features/scene/motion';

export type AttackMove = 'dash' | 'leap' | 'flurry';

/**
 * The hero's moving parts. Basic attacks own x/y/lean/stretch/trail; skills and
 * damage move the cast values, so neither interrupts the other mid-animation.
 */
export interface HeroMotion {
  x: Animated.Value;
  y: Animated.Value;
  /** -1 (wind-up) .. 1 (strike) */
  lean: Animated.Value;
  /** 1 = stretched along the run, -1 = squashed on impact */
  stretch: Animated.Value;
  /** afterimage strength, 0 .. 1 */
  trail: Animated.Value;
  castX: Animated.Value;
  castLean: Animated.Value;
  hurt: Animated.Value;
}

export function useHeroMotion(): HeroMotion {
  const make = () => new Animated.Value(0);
  return useRef<HeroMotion>({
    x: make(),
    y: make(),
    lean: make(),
    stretch: make(),
    trail: make(),
    castX: make(),
    castLean: make(),
    hurt: make(),
  }).current;
}

const OUT = Easing.out(Easing.quad);
const IN = Easing.in(Easing.quad);
const BOTH = Easing.inOut(Easing.quad);

type Step = [toValue: number, ms: number, easing?: (t: number) => number];

function track(v: Animated.Value, steps: readonly Step[]): Animated.CompositeAnimation {
  return Animated.sequence(
    steps.map(([toValue, duration, easing = BOTH]) =>
      Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE }),
    ),
  );
}

/**
 * Plays one basic attack: the hero closes in on the boss, hits and hops home.
 * Holding still right after a blow is the hit stop. Every move ends within the
 * attack interval. Returns the ms at which each blow lands.
 *
 * `reach` is the px from the hero's spot to the boss.
 */
export function playAttack(m: HeroMotion, move: AttackMove, reach: number): number[] {
  const hop = -reach * 0.22;
  const back = -reach * 0.12;
  const run = (tracks: Record<'x' | 'y' | 'lean' | 'stretch' | 'trail', Step[]>) =>
    Animated.parallel([
      track(m.x, tracks.x),
      track(m.y, tracks.y),
      track(m.lean, tracks.lean),
      track(m.stretch, tracks.stretch),
      track(m.trail, tracks.trail),
    ]).start();

  switch (move) {
    // crouch back, shoot forward, freeze on the blow, hop home
    case 'dash':
      run({
        x: [[back, 130, OUT], [reach, 110, IN], [reach, 90], [0, 280]],
        y: [[0, 130], [-6, 110], [-6, 90], [hop, 140, OUT], [0, 140, IN]],
        lean: [[-1, 130], [1.4, 110, IN], [1.4, 90], [-0.4, 140], [0, 140]],
        stretch: [[-0.7, 130], [1, 90], [-1, 20], [-1, 90], [0.4, 140], [0, 140]],
        trail: [[0, 130], [1, 40], [1, 70], [0, 120]],
      });
      return [240];
    // jump high and slam down on the boss
    case 'leap':
      run({
        x: [[back, 120, OUT], [reach * 0.6, 150, OUT], [reach, 100, IN], [reach, 130], [0, 280]],
        y: [[0, 120], [-reach * 0.9, 150, OUT], [0, 100, IN], [0, 130], [hop * 1.6, 140, OUT], [0, 140, IN]],
        lean: [[-1, 120], [-1.8, 150], [2.2, 100, IN], [2.2, 130], [0, 280]],
        stretch: [[-1, 120], [0.8, 150], [0.4, 100], [-1.4, 20], [-1.4, 110], [0.4, 140], [0, 140]],
        trail: [[0, 120], [1, 60], [1, 190], [0, 120]],
      });
      return [370];
    // run in and jab three times
    case 'flurry': {
      const near = reach * 0.8;
      const jab: Step[] = [[near, 60, OUT], [reach, 50, IN]];
      run({
        x: [[back, 110, OUT], [reach, 100, IN], ...jab, ...jab, [reach, 40], [0, 260]],
        y: [[0, 110], [-6, 100], [-18, 60], [0, 50], [-18, 60], [0, 50], [0, 40], [hop, 130, OUT], [0, 130, IN]],
        lean: [[-1, 110], [1.2, 100], [-0.4, 60], [1.4, 50], [-0.4, 60], [1.6, 50], [1.6, 40], [0, 260]],
        stretch: [[-0.6, 110], [1, 100], [0.4, 60], [-0.8, 50], [0.4, 60], [-1, 50], [-1, 40], [0, 260]],
        trail: [[0, 110], [1, 40], [0.7, 280], [0, 120]],
      });
      return [210, 320, 430];
    }
  }
}
