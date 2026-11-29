import { describe, expect, it } from 'vitest';
import { levelForXp, levelProgress, maxHpForLevel, xpAtLevelStart, xpToNextLevel } from '../src';

describe('progression', () => {
  it('starts at level 1', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
  });

  it('levels up at curve thresholds', () => {
    expect(xpToNextLevel(1)).toBe(100);
    expect(xpToNextLevel(2)).toBe(282);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(381)).toBe(2);
    expect(levelForXp(382)).toBe(3);
  });

  it('reports progress inside the current level', () => {
    const p = levelProgress(150);
    expect(p.level).toBe(2);
    expect(p.xpIntoLevel).toBe(150 - xpAtLevelStart(2));
  });

  it('grows max HP with level', () => {
    expect(maxHpForLevel(1)).toBe(100);
    expect(maxHpForLevel(11)).toBe(150);
  });
});
