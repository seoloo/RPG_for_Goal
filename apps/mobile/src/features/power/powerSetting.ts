import { useEffect, useState } from 'react';
import { readKey, writeKey } from '@/platform/kv';

/** Choices for the automatic power save: untouched this long while studying; null = only by the button. */
export const POWER_SAVE_CHOICES = [null, 30_000, 60_000, 180_000, 300_000] as const;
export type PowerSaveDelay = (typeof POWER_SAVE_CHOICES)[number];

const DEFAULT: PowerSaveDelay = 60_000;
/** Per device and cosmetic: the delay in ms, or "off". */
const KEY = 'rpg.powerSaveAfter';

let delay: PowerSaveDelay = DEFAULT;
let loaded = false;
const listeners = new Set<() => void>();

function parse(raw: string | null): PowerSaveDelay {
  if (raw === 'off') return null;
  const ms = Number(raw);
  return POWER_SAVE_CHOICES.find((c) => c === ms) ?? DEFAULT;
}

function load(): void {
  if (loaded) return;
  loaded = true;
  void readKey(KEY).then((raw) => {
    delay = parse(raw);
    listeners.forEach((l) => l());
  });
}

export function setPowerSaveDelay(next: PowerSaveDelay): void {
  delay = next;
  void writeKey(KEY, next === null ? 'off' : String(next));
  listeners.forEach((l) => l());
}

/** How long a study screen stays untouched before power save; null = never on its own. */
export function usePowerSaveDelay(): PowerSaveDelay {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    listeners.add(listener);
    load();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return delay;
}

export function powerSaveLabel(d: PowerSaveDelay): string {
  if (d === null) return '끄기';
  return d < 60_000 ? `${d / 1000}초` : `${d / 60_000}분`;
}
