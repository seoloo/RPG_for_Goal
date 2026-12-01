import { useCallback, useEffect, useState } from 'react';

/** Untouched this long during a study session → the power-save screen comes up. */
export const POWER_SAVE_AFTER_MS = 60_000;

/**
 * Idle-game "power save": the screen has to stay on for the study heartbeat
 * (iOS stops JS in the background), so during a long session the animated
 * raid is swapped for a still, mostly black screen. Any touch wakes it up.
 */
export function usePowerSave(fighting: boolean) {
  const [asleep, setAsleep] = useState(false);
  const [touches, setTouches] = useState(0);

  useEffect(() => {
    if (!fighting || asleep) return;
    const timer = setTimeout(() => setAsleep(true), POWER_SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [fighting, asleep, touches]);

  /** Any touch on the screen restarts the idle countdown. */
  const poke = useCallback(() => setTouches((n) => n + 1), []);
  const sleep = useCallback(() => setAsleep(true), []);
  const wake = useCallback(() => setAsleep(false), []);

  return { asleep: fighting && asleep, poke, sleep, wake };
}
