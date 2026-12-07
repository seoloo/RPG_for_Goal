import { useEffect, useState } from 'react';
import { CHARACTER_STAGE_LEVELS, characterStage, type CharacterStage } from '@rpg/core';
import { readKey, writeKey } from '@/platform/kv';

const APPEARANCE_KEY = 'rpg.appearance';

/** Display names of the character looks, by stage (index 0 unused). */
export const STAGE_NAME = ['', '견습생', '모험가', '기사', '대현자'] as const;

export const CHARACTER_STAGES: readonly CharacterStage[] = [1, 2, 3, 4];

/** Level at which a look unlocks. */
export function stageUnlockLevel(stage: CharacterStage): number {
  return CHARACTER_STAGE_LEVELS[stage - 1] ?? 1;
}

/**
 * The look the player picked in the collection, per device and cosmetic only
 * (no game rule depends on it). null = always the newest unlocked look.
 */
let chosen: CharacterStage | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function parseStage(raw: string | null): CharacterStage | null {
  const n = Number(raw);
  return CHARACTER_STAGES.find((s) => s === n) ?? null;
}

function load(): void {
  if (loaded) return;
  loaded = true;
  void readKey(APPEARANCE_KEY).then((raw) => {
    chosen = parseStage(raw);
    listeners.forEach((l) => l());
  });
}

/** Pick a look; null (or the newest unlocked one) follows the level again. */
export function chooseAppearance(stage: CharacterStage | null, level: number): void {
  chosen = stage === null || stage >= characterStage(level) ? null : stage;
  void writeKey(APPEARANCE_KEY, chosen === null ? '' : String(chosen));
  listeners.forEach((l) => l());
}

/** The look to draw for this level: the picked one if it is unlocked, else the newest. */
export function useAppearance(level: number): CharacterStage {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    listeners.add(listener);
    load();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const unlocked = characterStage(level);
  return chosen !== null && chosen <= unlocked ? chosen : unlocked;
}
