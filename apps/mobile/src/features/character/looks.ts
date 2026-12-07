import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { CHARACTER_STAGE_LEVELS, HERO_LOOK_LEVELS, isHeroId, type CharacterStage } from '@rpg/core';
import { DEAD_CHARACTER, characterImage } from '@/features/art/images';
import { HERO_ART } from '@/features/art/heroArt';
import { HERO_INFO } from '@/features/heroes/heroInfo';
import { readKey, writeKey } from '@/platform/kv';

/** One look of a hero, worn from `level` on. */
export interface Look {
  level: number;
  name: string;
  image: ImageSourcePropType;
}

const LEGACY_NAMES = ['견습생', '모험가', '기사', '대현자'] as const;
const LEGACY_STAGES: readonly CharacterStage[] = [1, 2, 3, 4];

/** The looks of the character from before heroes (shown until the first pick). */
const LEGACY: readonly Look[] = LEGACY_STAGES.map((s) => ({
  level: CHARACTER_STAGE_LEVELS[s - 1] ?? 1,
  name: LEGACY_NAMES[s - 1] ?? '',
  image: characterImage(s),
}));

/** Every look of a hero, lowest level first; the first one is worn from Lv.1. */
export function looksOf(heroId: string | null): readonly Look[] {
  if (!isHeroId(heroId)) return LEGACY;
  const art = HERO_ART[heroId];
  const titles = HERO_INFO[heroId].titles;
  return HERO_LOOK_LEVELS.flatMap((level, i) => {
    const image = art.stages[i];
    return image ? [{ level, name: titles[i] ?? `Lv.${level}`, image }] : [];
  });
}

/** The death scene of a hero (the old character before the first pick). */
export function deadImageOf(heroId: string | null): ImageSourcePropType {
  return isHeroId(heroId) ? HERO_ART[heroId].dead : DEAD_CHARACTER;
}

/** The newest look this level has opened. */
export function newestLook(looks: readonly Look[], level: number): Look {
  const open = looks.filter((l) => l.level <= level);
  const last = open[open.length - 1] ?? looks[0];
  if (!last) throw new Error('a hero needs at least one look');
  return last;
}

/** Level of the next look to open, null once all are open. */
export function nextLookLevel(heroId: string | null, level: number): number | null {
  return looksOf(heroId).find((l) => l.level > level)?.level ?? null;
}

/**
 * Looks picked in the collection, per hero (`legacy` before the first pick):
 * the level of the picked look. Per device and cosmetic only; no game rule
 * depends on it. A hero without an entry wears its newest look.
 */
const LOOKS_KEY = 'rpg.looks';
/** Before heroes: the picked legacy stage (1-4). */
const OLD_KEY = 'rpg.appearance';

let picked: Record<string, number> = {};
let loaded = false;
const listeners = new Set<() => void>();
const keyOf = (heroId: string | null) => heroId ?? 'legacy';

function parse(raw: string | null): Record<string, number> {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return {};
    return Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => typeof e[1] === 'number'));
  } catch {
    return {};
  }
}

function load(): void {
  if (loaded) return;
  loaded = true;
  void Promise.all([readKey(LOOKS_KEY), readKey(OLD_KEY)]).then(([raw, old]) => {
    picked = parse(raw);
    const stage = Number(old);
    const legacy = LEGACY[stage - 1];
    if (!('legacy' in picked) && legacy) picked.legacy = legacy.level;
    listeners.forEach((l) => l());
  });
}

/** Wear a look; null (or the newest open one) follows the level again. */
export function chooseLook(heroId: string | null, lookLevel: number | null, level: number): void {
  const key = keyOf(heroId);
  const next = { ...picked };
  if (lookLevel === null || lookLevel >= newestLook(looksOf(heroId), level).level) delete next[key];
  else next[key] = lookLevel;
  picked = next;
  void writeKey(LOOKS_KEY, JSON.stringify(picked));
  listeners.forEach((l) => l());
}

/** The look to draw: the picked one if this level has opened it, else the newest. */
export function useLook(heroId: string | null, level: number): Look {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    listeners.add(listener);
    load();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const looks = looksOf(heroId);
  const want = picked[keyOf(heroId)];
  const worn = want === undefined ? undefined : looks.find((l) => l.level === want && l.level <= level);
  return worn ?? newestLook(looks, level);
}
