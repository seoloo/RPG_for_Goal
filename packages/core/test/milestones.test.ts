import { describe, expect, it } from 'vitest';
import { milestonesSince } from '../src/milestones';
import type { CharacterState } from '../src/types';

const char = (level: number, deaths: number, heroId: string | null = null): CharacterState => ({
  level,
  heroId,
  deaths,
  xpTotal: 0,
  hp: 50,
  maxHp: 100,
  streak: 0,
});

describe('milestonesSince', () => {
  it('reports nothing on the first look', () => {
    expect(milestonesSince(null, char(3, 1))).toEqual([]);
  });

  it('reports a level-up across several levels at once', () => {
    expect(milestonesSince({ level: 2, deaths: 0 }, char(4, 0))).toEqual([{ kind: 'level_up', from: 2, to: 4 }]);
  });

  it('reports a death instead of a level-up when both happened', () => {
    expect(milestonesSince({ level: 2, deaths: 0 }, char(3, 1))).toEqual([{ kind: 'death', times: 1, level: 3 }]);
  });

  it('reports nothing when only XP or HP moved', () => {
    expect(milestonesSince({ level: 2, deaths: 1 }, char(2, 1))).toEqual([]);
  });

  it('stays quiet when another hero takes over', () => {
    expect(milestonesSince({ level: 3, deaths: 0, heroId: 'ink_mage' }, char(20, 0, 'cat_thief'))).toEqual([]);
  });

  it('still reports for the same hero, and for snapshots from before heroes', () => {
    expect(milestonesSince({ level: 3, deaths: 0, heroId: 'ink_mage' }, char(4, 0, 'ink_mage'))).toHaveLength(1);
    expect(milestonesSince({ level: 3, deaths: 0 }, char(4, 0, 'ink_mage'))).toHaveLength(1);
  });
});
