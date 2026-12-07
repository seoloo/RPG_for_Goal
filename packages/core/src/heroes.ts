import { BALANCE } from './balance';

/**
 * Playable heroes. Each keeps its own level, XP and HP; the streak, the
 * collection, goals and bosses belong to the account. Mirrors
 * app_private.hero_ids() (same ids, same order).
 */
export const HERO_IDS = [
  'ink_mage',
  'book_knight',
  'fox_scholar',
  'clockwork_doll',
  'night_pilgrim',
  'cat_thief',
  'map_explorer',
  'paper_samurai',
  'star_astrologer',
  'mushroom_druid',
] as const;

export type HeroId = (typeof HERO_IDS)[number];

export function isHeroId(v: string | null | undefined): v is HeroId {
  return HERO_IDS.some((id) => id === v);
}

/** How many heroes may be unlocked with this sum of all heroes' levels (the first pick included). */
export function heroUnlocksAllowed(totalLevel: number): number {
  return BALANCE.heroUnlockTotalLevels.filter((t) => t <= totalLevel).length;
}

/**
 * Sum of levels needed before the next hero can be unlocked, null once all
 * are open. Levels can drop (death), unlocks never do: count from whichever is higher.
 */
export function nextHeroUnlockAt(totalLevel: number, unlocked: number): number | null {
  const reached = Math.max(heroUnlocksAllowed(totalLevel), unlocked);
  return BALANCE.heroUnlockTotalLevels[reached] ?? null;
}
