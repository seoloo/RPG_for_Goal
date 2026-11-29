import { BALANCE as B } from './balance';

/** XP needed to go from `level` to `level + 1`. Mirrors app_private.level_for_xp. */
export function xpToNextLevel(level: number): number {
  return Math.floor(B.levelCurveBase * Math.pow(level, B.levelCurveExponent));
}

export function levelForXp(xpTotal: number): number {
  let level = 1;
  let need = 0;
  for (;;) {
    need += xpToNextLevel(level);
    if (xpTotal < need || level >= B.maxLevel) return level;
    level += 1;
  }
}

/** Total XP at which `level` starts. */
export function xpAtLevelStart(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l += 1) total += xpToNextLevel(l);
  return total;
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForLevel: number;
  ratio: number;
}

export function levelProgress(xpTotal: number): LevelProgress {
  const level = levelForXp(xpTotal);
  const xpIntoLevel = xpTotal - xpAtLevelStart(level);
  const xpForLevel = xpToNextLevel(level);
  return { level, xpIntoLevel, xpForLevel, ratio: Math.min(1, xpIntoLevel / xpForLevel) };
}

/** Mirrors app_private.max_hp. */
export function maxHpForLevel(level: number): number {
  return B.baseMaxHp + B.maxHpPerLevel * (level - 1);
}
