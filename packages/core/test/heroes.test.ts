import { describe, expect, it } from 'vitest';
import { HERO_IDS, heroUnlocksAllowed, isHeroId, nextHeroUnlockAt } from '../src/heroes';
import { BALANCE } from '../src/balance';

describe('heroes', () => {
  it('has one unlock level per hero, starting with the free first pick', () => {
    expect(BALANCE.heroUnlockTotalLevels).toHaveLength(HERO_IDS.length);
    expect(BALANCE.heroUnlockTotalLevels[0]).toBe(0);
  });

  it('opens one more hero at each total level', () => {
    expect([0, 4, 5, 9, 10, 79, 80, 999].map(heroUnlocksAllowed)).toEqual([1, 1, 2, 2, 3, 9, 10, 10]);
  });

  it('points at the next total level, never back after a level loss', () => {
    expect(nextHeroUnlockAt(4, 1)).toBe(5);
    expect(nextHeroUnlockAt(6, 1)).toBe(10);
    expect(nextHeroUnlockAt(6, 2)).toBe(10);
    expect(nextHeroUnlockAt(3, 3)).toBe(15);
    expect(nextHeroUnlockAt(200, 10)).toBeNull();
  });

  it('knows its ids', () => {
    expect(isHeroId('cat_thief')).toBe(true);
    expect(isHeroId('dragon')).toBe(false);
    expect(isHeroId(null)).toBe(false);
  });
});
