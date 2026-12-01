import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { NATIVE } from './motion';
import { timeTint } from './timeOfDay';

const MOTES = 7;

/** Ambience of the background: quiet library, torch-lit dungeon, red exam hall. */
export type SceneMood = 'calm' | 'dungeon' | 'arena';

const MOTE_LOOK: Record<SceneMood, { color: string; size: number; rise: number; periodMs: number }> = {
  calm: { color: '#fde68a', size: 5, rise: 40, periodMs: 6500 }, // fireflies / candle dust
  dungeon: { color: '#fb923c', size: 4, rise: 90, periodMs: 4200 }, // torch embers
  arena: { color: '#fca5a5', size: 4, rise: 110, periodMs: 3800 }, // ash from the red sky
};

const FLICKER: Record<SceneMood, string> = { calm: '#ffb347', dungeon: '#ff8c2a', arena: '#ff3b30' };

interface MoteSeed {
  x: number;
  y: number;
  dx: number;
  delay: number;
  speed: number;
}

/** A drifting, twinkling speck that loops forever from a random spot. */
function Mote({ seed, mood, running }: { seed: MoteSeed; mood: SceneMood; running: boolean }) {
  const look = MOTE_LOOK[mood];
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!running) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(seed.delay),
        Animated.timing(t, { toValue: 1, duration: look.periodMs * seed.speed, easing: Easing.linear, useNativeDriver: NATIVE }),
        Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, seed, look.periodMs, running]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.mote,
        {
          left: `${seed.x}%`,
          top: `${seed.y}%`,
          width: look.size,
          height: look.size,
          borderRadius: look.size,
          backgroundColor: look.color,
          shadowColor: look.color,
          opacity: t.interpolate({ inputRange: [0, 0.2, 0.5, 0.8, 1], outputRange: [0, 1, 0.4, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -look.rise] }) },
            { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, seed.dx, 0] }) },
          ],
        },
      ]}
    />
  );
}

/** Irregular warm light, like candles or torches just off screen. */
function useFlicker(running: boolean): Animated.Value {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (!running) return;
    const steps = Array.from({ length: 10 }, () =>
      Animated.timing(v, {
        toValue: 0.2 + Math.random() * 0.8,
        duration: 90 + Math.random() * 260,
        useNativeDriver: NATIVE,
      }),
    );
    const loop = Animated.loop(Animated.sequence(steps));
    loop.start();
    return () => loop.stop();
  }, [v, running]);
  return v;
}

/** Hour of the device clock, refreshed every 10 minutes (display only). */
function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 10 * 60_000);
    return () => clearInterval(timer);
  }, []);
  return hour;
}

/** Specks drifting in the air; sits between the background and the figures. */
export function AmbientMotes({ mood, running }: { mood: SceneMood; running: boolean }) {
  const seeds = useMemo<MoteSeed[]>(
    () =>
      Array.from({ length: MOTES }, (_, i) => ({
        x: 6 + ((i * 87) % 88) + Math.random() * 6,
        y: 35 + Math.random() * 45,
        dx: (Math.random() - 0.5) * 40,
        delay: Math.random() * 3000,
        speed: 0.8 + Math.random() * 0.5,
      })),
    [],
  );
  return (
    <>
      {seeds.map((s, i) => (
        <Mote key={i} seed={s} mood={mood} running={running} />
      ))}
    </>
  );
}

/** Light over the whole scene: flickering fire glow plus the time-of-day wash. */
export function AmbientLight({ mood, running }: { mood: SceneMood; running: boolean }) {
  const flicker = useFlicker(running);
  const tint = timeTint(useHour());
  return (
    <>
      <View pointerEvents="none" style={[styles.cover, { backgroundColor: tint.color, opacity: tint.opacity }]} />
      <Animated.View
        pointerEvents="none"
        style={[styles.cover, { backgroundColor: FLICKER[mood], opacity: Animated.multiply(flicker, 0.09) }]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  mote: { position: 'absolute', shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
