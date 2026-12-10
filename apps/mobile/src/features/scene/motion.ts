import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';

// The native driver is not available on web; transforms still animate there.
export const NATIVE = Platform.OS !== 'web';

/** Quick horizontal shake, e.g. when hit. */
export function shake(v: Animated.Value, distance = 8): void {
  Animated.sequence(
    [distance, -distance, distance * 0.6, -distance * 0.6, 0].map((toValue) =>
      Animated.timing(v, { toValue, duration: 50, useNativeDriver: NATIVE }),
    ),
  ).start();
}

/** Two-axis jolt for the whole scene (a kill, a heavy hit). */
export function screenShake(v: Animated.ValueXY, strength = 6): void {
  const steps = [
    { x: strength, y: -strength * 0.5 },
    { x: -strength * 0.8, y: strength * 0.6 },
    { x: strength * 0.5, y: strength * 0.3 },
    { x: -strength * 0.3, y: -strength * 0.3 },
    { x: 0, y: 0 },
  ];
  Animated.sequence(steps.map((toValue) => Animated.timing(v, { toValue, duration: 45, useNativeDriver: NATIVE }))).start();
}

/** Lunge forward and back (an attack). */
export function lunge(v: Animated.Value, distance: number): void {
  Animated.sequence([
    Animated.timing(v, { toValue: distance, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    Animated.timing(v, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
  ]).start();
}

/**
 * A full swing: short wind-up back, a fast lunge while leaning forward, then
 * a settle. `x` is the horizontal offset, `lean` goes -1 (wind-up) .. 1 (strike).
 * Returns the delay in ms until the blow lands.
 */
export function swing(x: Animated.Value, lean: Animated.Value, distance: number): number {
  const windUp = 140;
  const strike = 110;
  Animated.parallel([
    Animated.sequence([
      Animated.timing(x, { toValue: -distance * 0.25, duration: windUp, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(x, { toValue: distance, duration: strike, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(x, { toValue: 0, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
    ]),
    Animated.sequence([
      Animated.timing(lean, { toValue: -1, duration: windUp, useNativeDriver: NATIVE }),
      Animated.timing(lean, { toValue: 1, duration: strike, useNativeDriver: NATIVE }),
      Animated.spring(lean, { toValue: 0, friction: 4, useNativeDriver: NATIVE }),
    ]),
  ]).start();
  return windUp + strike;
}

/** Wind-up, dash and glide back of a pet's attack: ms until the blow lands. */
export const DASH_HIT_MS = 120 + 180;

/**
 * A pet's attack run: a short wind-up back, a dash at the boss on a low arc,
 * a beat at the target and a glide home. `tilt` goes -1 (wind-up) .. 1 (strike).
 */
export function dash(x: Animated.Value, y: Animated.Value, tilt: Animated.Value, distance: number): void {
  const t = (v: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.quad)) =>
    Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE });
  Animated.parallel([
    Animated.sequence([
      t(x, -12, 120, Easing.out(Easing.quad)),
      t(x, distance, 180, Easing.in(Easing.quad)),
      Animated.delay(90),
      t(x, 0, 520),
    ]),
    Animated.sequence([t(y, 4, 120), t(y, -26, 180), Animated.delay(90), t(y, 0, 520)]),
    Animated.sequence([t(tilt, -1, 120), t(tilt, 1, 180), Animated.delay(90), t(tilt, 0, 520)]),
  ]).start();
}

/** Pushed back by a blow, then recovers with a little wobble. */
export function knockback(x: Animated.Value, distance: number): void {
  Animated.sequence([
    Animated.timing(x, { toValue: distance, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    Animated.spring(x, { toValue: 0, friction: 5, tension: 90, useNativeDriver: NATIVE }),
  ]).start();
}

/** Snaps to `peak` on a blow and springs back with a wobble (squash, tilt, a lift off the ground). */
export function recoil(v: Animated.Value, peak: number, riseMs = 60): void {
  Animated.sequence([
    Animated.timing(v, { toValue: peak, duration: riseMs, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    Animated.spring(v, { toValue: 0, friction: 4, tension: 120, useNativeDriver: NATIVE }),
  ]).start();
}

/** Small jump with a squash on landing. `y` is the vertical offset, `squash` 0 = normal. */
export function hop(y: Animated.Value, squash: Animated.Value, height = 16): void {
  Animated.sequence([
    Animated.timing(squash, { toValue: 1, duration: 90, useNativeDriver: NATIVE }),
    Animated.parallel([
      Animated.timing(squash, { toValue: -0.6, duration: 120, useNativeDriver: NATIVE }),
      Animated.timing(y, { toValue: -height, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    ]),
    Animated.timing(y, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
    Animated.timing(squash, { toValue: 0.8, duration: 70, useNativeDriver: NATIVE }),
    Animated.spring(squash, { toValue: 0, friction: 4, useNativeDriver: NATIVE }),
  ]).start();
}

/** Brief fade-in-and-out pulse from 0 to 1 and back. */
export function flash(v: Animated.Value, durationMs = 180): void {
  Animated.sequence([
    Animated.timing(v, { toValue: 1, duration: durationMs / 2, useNativeDriver: NATIVE }),
    Animated.timing(v, { toValue: 0, duration: durationMs / 2, useNativeDriver: NATIVE }),
  ]).start();
}

/** Endless linear 0 → 1 (rotations in short overlays; ambient loops use LoopView). */
export function useSpin(periodMs: number, running = true): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!running) return;
    v.setValue(0);
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: periodMs, easing: Easing.linear, useNativeDriver: NATIVE }),
    );
    loop.start();
    return () => loop.stop();
  }, [v, periodMs, running]);
  return v;
}
