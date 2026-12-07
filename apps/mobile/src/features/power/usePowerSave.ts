import { useCallback, useEffect, useState } from 'react';
import { usePowerSaveDelay } from './powerSetting';

/**
 * Idle-game "power save": the screen has to stay on for the study (or reading) heartbeat
 * (iOS stops JS in the background), so during a long session the animated
 * raid is swapped for a still, mostly black screen. Any touch wakes it up.
 * It comes up on its own after the delay set in the character tab (or never),
 * and at once from the 🌙 button.
 */
export function usePowerSave(fighting: boolean) {
  const [asleep, setAsleep] = useState(false);
  const [touches, setTouches] = useState(0);
  const delay = usePowerSaveDelay();

  useEffect(() => {
    if (!fighting || asleep || delay === null) return;
    const timer = setTimeout(() => setAsleep(true), delay);
    return () => clearTimeout(timer);
  }, [fighting, asleep, touches, delay]);

  /** Any touch on the screen restarts the idle countdown. */
  const poke = useCallback(() => setTouches((n) => n + 1), []);
  const sleep = useCallback(() => setAsleep(true), []);
  const wake = useCallback(() => setAsleep(false), []);

  return { asleep: fighting && asleep, poke, sleep, wake };
}
