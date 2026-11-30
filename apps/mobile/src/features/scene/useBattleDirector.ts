import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { FX } from '@/features/art/images';
import { useFloatingTexts } from './FloatingTexts';
import { useParticles } from './Particles';
import { NATIVE, flash, knockback, screenShake, shake, swing } from './motion';
import type { SceneTarget } from './sceneTarget';

const ATTACK_EVERY_MS = 2400;

/** Where things stand inside the scene, in % of its box (for effects). */
export const SPOT = {
  target: { x: 74, y: 56 },
  hero: { x: 26, y: 62 },
} as const;

/** One-shot effect sprite: pops in, fades out. */
function useBurst() {
  const v = useRef(new Animated.Value(0)).current;
  const fire = useCallback(
    (durationMs = 420) => {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: durationMs, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
    },
    [v],
  );
  const opacity = v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.3] });
  return { fire, opacity, scale };
}

export interface Leaving {
  target: SceneTarget;
  id: number;
}

/**
 * Choreography of the home battle. Purely visual: every number it shows comes
 * from the server (credited minutes, HP). Between heartbeats the swings are only motion.
 */
export function useBattleDirector({
  target,
  fighting,
  creditedSeconds,
  hp,
}: {
  target: SceneTarget | null;
  fighting: boolean;
  creditedSeconds: number;
  hp: number;
}) {
  const heroX = useRef(new Animated.Value(0)).current;
  const heroLean = useRef(new Animated.Value(0)).current;
  const heroHurt = useRef(new Animated.Value(0)).current;
  const targetX = useRef(new Animated.Value(0)).current;
  const targetIn = useRef(new Animated.Value(1)).current;
  const targetWhite = useRef(new Animated.Value(0)).current;
  const camera = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const redFlash = useRef(new Animated.Value(0)).current;
  const leave = useRef(new Animated.Value(0)).current;
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const slash = useBurst();
  const spark = useBurst();
  const sparkle = useBurst();
  const floats = useFloatingTexts();
  const particles = useParticles();
  const { push } = floats;
  const fireParticles = particles.fire;
  const fireSlash = slash.fire;
  const fireSpark = spark.fire;
  const fireSparkle = sparkle.fire;
  const targetKey = target?.key ?? null;

  // Auto-attack loop while a study session runs.
  useEffect(() => {
    if (!fighting || !targetKey) return;
    let landing: ReturnType<typeof setTimeout> | null = null;
    const timer = setInterval(() => {
      const hitAt = swing(heroX, heroLean, 34);
      landing = setTimeout(() => {
        fireSlash(320);
        knockback(targetX, 14);
        flash(targetWhite, 160);
        fireParticles({ ...SPOT.target, color: '#fde68a', image: FX.hitSpark, count: 4, spread: 36, size: 14, durationMs: 420 });
      }, hitAt);
    }, ATTACK_EVERY_MS);
    return () => {
      clearInterval(timer);
      if (landing) clearTimeout(landing);
    };
  }, [fighting, targetKey, heroX, heroLean, targetX, targetWhite, fireSlash, fireParticles]);

  // Each credited minute (from the server heartbeat) is a real, heavier hit.
  const lastMinutes = useRef<number | null>(null);
  const minutes = Math.floor(creditedSeconds / 60);
  useEffect(() => {
    const prev = lastMinutes.current;
    lastMinutes.current = minutes;
    if (prev === null || !fighting || minutes <= prev) return;
    fireSpark();
    screenShake(camera, 3);
    fireParticles({ ...SPOT.target, color: '#fde047', image: FX.hitSpark, count: 8, spread: 70, size: 20, fall: 20 });
    push(`+${minutes - prev}분`, '#fde047', 66);
  }, [minutes, fighting, push, fireSpark, fireParticles, camera]);

  // A new target mid-fight means the last one fell (a 30-minute block was completed).
  const lastTarget = useRef<SceneTarget | null>(null);
  useEffect(() => {
    const prev = lastTarget.current;
    lastTarget.current = target;
    if (!target || !prev || prev.key === target.key) return;
    let delay = 0;
    if (fighting) {
      setLeaving({ target: prev, id: Date.now() });
      leave.setValue(0);
      Animated.timing(leave, { toValue: 1, duration: 750, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(
        () => setLeaving(null),
      );
      screenShake(camera, 9);
      fireSparkle(900);
      fireParticles({ ...SPOT.target, color: '#fcd34d', image: FX.sparkle, count: 12, spread: 110, size: 26, durationMs: 900 });
      push('처치!', '#fcd34d', 44);
      delay = 350;
    }
    targetIn.setValue(0);
    Animated.sequence([
      Animated.delay(delay),
      Animated.timing(targetIn, { toValue: 1, duration: 600, easing: Easing.out(Easing.back(1.4)), useNativeDriver: NATIVE }),
    ]).start();
    // Only the key matters: the same target object may be rebuilt every render.
  }, [targetKey]);

  // HP changes reported by the server: shake on damage, sparkle on heal.
  const lastHp = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastHp.current;
    lastHp.current = hp;
    if (prev === null || prev === hp) return;
    const delta = hp - prev;
    if (delta < 0) {
      shake(heroX, 10);
      flash(heroHurt, 300);
      flash(redFlash, 420);
      screenShake(camera, 5);
      push(`${delta}`, '#f87171', 14);
    } else {
      fireParticles({ ...SPOT.hero, color: '#86efac', image: FX.sparkle, count: 6, spread: 50, size: 20, fall: -30 });
      push(`+${delta}`, '#4ade80', 14);
    }
  }, [hp, heroX, heroHurt, redFlash, camera, push, fireParticles]);

  return {
    minutes,
    hero: { x: heroX, lean: heroLean, hurt: heroHurt },
    target: { x: targetX, enter: targetIn, white: targetWhite },
    camera,
    redFlash,
    leaving,
    leave,
    slash,
    spark,
    sparkle,
    floats,
    particles,
  };
}
