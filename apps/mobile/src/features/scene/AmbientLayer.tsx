import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LoopView, type LoopSpec } from './LoopView';
import { timeTint } from './timeOfDay';

const MOTES = 6;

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
  const loop = useMemo<LoopSpec>(
    () => ({
      frames: [0, 0.2, 0.5, 0.8, 1].map(
        (at, i) =>
          [
            at,
            {
              opacity: [0, 1, 0.4, 1, 0][i] ?? 0,
              translateY: Math.round(-look.rise * at),
              translateX: Math.round(seed.dx * Math.sin(Math.PI * at)),
            },
          ] as const,
      ),
      ms: Math.round(look.periodMs * seed.speed),
      delayMs: Math.round(seed.delay),
      linear: true,
    }),
    [look, seed],
  );
  return (
    <LoopView
      loop={loop}
      running={running}
      style={[
        styles.mote,
        {
          left: `${seed.x}%`,
          top: `${seed.y}%`,
          width: look.size,
          height: look.size,
          borderRadius: look.size,
          backgroundColor: look.color,
        },
      ]}
    />
  );
}

/** Irregular warm light, like candles or torches just off screen (one fixed random pattern). */
const FLICKER_LOOP: LoopSpec = {
  frames: [0, 0.1, 0.22, 0.3, 0.45, 0.52, 0.66, 0.74, 0.88, 1].map(
    (at, i) => [at, { opacity: [0.05, 0.08, 0.03, 0.09, 0.05, 0.08, 0.02, 0.07, 0.04, 0.05][i] ?? 0.05 }] as const,
  ),
  ms: 2600,
  linear: true,
};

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
  const tint = timeTint(useHour());
  return (
    <>
      <View pointerEvents="none" style={[styles.cover, { backgroundColor: tint.color, opacity: tint.opacity }]} />
      <LoopView loop={FLICKER_LOOP} running={running} style={[styles.cover, { backgroundColor: FLICKER[mood] }]} />
    </>
  );
}

const styles = StyleSheet.create({
  mote: { position: 'absolute' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
