import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';

// The native driver is not available on web; transforms still animate there.
export const NATIVE = Platform.OS !== 'web';

/** Endless gentle up-down bob ("breathing") for idle characters. */
export function useBreathing(amplitude = 4, periodMs = 2400): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const half = periodMs / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: -amplitude, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(v, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, amplitude, periodMs]);
  return v;
}

/** Quick horizontal shake, e.g. when hit. */
export function shake(v: Animated.Value, distance = 8): void {
  Animated.sequence(
    [distance, -distance, distance * 0.6, -distance * 0.6, 0].map((toValue) =>
      Animated.timing(v, { toValue, duration: 50, useNativeDriver: NATIVE }),
    ),
  ).start();
}

/** Lunge forward and back (an attack). */
export function lunge(v: Animated.Value, distance: number): void {
  Animated.sequence([
    Animated.timing(v, { toValue: distance, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    Animated.timing(v, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
  ]).start();
}

/** Brief fade-in-and-out pulse from 0 to 1 and back. */
export function flash(v: Animated.Value, durationMs = 180): void {
  Animated.sequence([
    Animated.timing(v, { toValue: 1, duration: durationMs / 2, useNativeDriver: NATIVE }),
    Animated.timing(v, { toValue: 0, duration: durationMs / 2, useNativeDriver: NATIVE }),
  ]).start();
}
