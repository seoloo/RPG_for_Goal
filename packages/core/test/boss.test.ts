import { describe, expect, it } from 'vitest';
import { bossPlanAppliesToday, bossRewardXp, isBossEnraged } from '../src/boss';

describe('bossRewardXp', () => {
  it('pays 300 + 10 per planned hour, capped at 3000', () => {
    expect(bossRewardXp(10 * 60)).toBe(400);
    expect(bossRewardXp(100 * 60)).toBe(1300);
    expect(bossRewardXp(1000 * 60)).toBe(3000);
  });
});

describe('bossPlanAppliesToday', () => {
  const current = { deadline: '2027-01-10', totalMinutes: 6000 };
  it('applies the first plan today', () => {
    expect(bossPlanAppliesToday(null, current)).toBe(true);
  });
  it('applies harder plans today', () => {
    expect(bossPlanAppliesToday(current, { deadline: '2027-01-10', totalMinutes: 7200 })).toBe(true);
    expect(bossPlanAppliesToday(current, { deadline: '2027-01-05', totalMinutes: 6000 })).toBe(true);
  });
  it('delays easier plans to tomorrow', () => {
    expect(bossPlanAppliesToday(current, { deadline: '2027-01-10', totalMinutes: 3000 })).toBe(false);
    expect(bossPlanAppliesToday(current, { deadline: '2027-02-01', totalMinutes: 9000 })).toBe(false);
  });
});

describe('isBossEnraged', () => {
  const plan = { deadline: '2026-12-30', totalMinutes: 100 * 60 };
  it('stays calm more than 7 days out, even when behind', () => {
    expect(isBossEnraged({ startedOn: '2026-12-01', today: '2026-12-20', plan, damageMinutes: 0 })).toBe(false);
  });
  it('rages within 7 days when behind pace', () => {
    expect(isBossEnraged({ startedOn: '2026-12-01', today: '2026-12-25', plan, damageMinutes: 60 * 60 })).toBe(true);
  });
  it('stays calm within 7 days when on pace', () => {
    expect(isBossEnraged({ startedOn: '2026-12-01', today: '2026-12-25', plan, damageMinutes: 90 * 60 })).toBe(false);
  });
});
