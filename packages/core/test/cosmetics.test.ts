import { describe, expect, it } from 'vitest';
import { characterStage, compareRarity } from '../src/cosmetics';
import type { Rarity } from '../src/types';

describe('characterStage', () => {
  it('changes art at levels 5, 10 and 20', () => {
    expect([1, 4, 5, 9, 10, 19, 20, 999].map(characterStage)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('compareRarity', () => {
  it('orders common before legendary', () => {
    const shuffled: Rarity[] = ['legendary', 'common', 'epic', 'rare'];
    expect(shuffled.sort(compareRarity)).toEqual(['common', 'rare', 'epic', 'legendary']);
  });
});
