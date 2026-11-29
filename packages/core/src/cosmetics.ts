import type { Rarity } from './types';

/** Display order of rarities, most common first. */
export const RARITY_ORDER: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary'];

/** Level at which each character art stage starts (stage 1 starts at level 1). */
export const CHARACTER_STAGE_LEVELS = [1, 5, 10, 20] as const;

export type CharacterStage = 1 | 2 | 3 | 4;

/** Which character art to show for a level. Purely cosmetic. */
export function characterStage(level: number): CharacterStage {
  if (level >= 20) return 4;
  if (level >= 10) return 3;
  if (level >= 5) return 2;
  return 1;
}

export function compareRarity(a: Rarity, b: Rarity): number {
  return RARITY_ORDER.indexOf(a) - RARITY_ORDER.indexOf(b);
}
