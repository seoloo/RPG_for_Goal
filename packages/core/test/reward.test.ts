import { describe, expect, it } from 'vitest';
import { commitmentXp, distractionDamage, settleGoalDay } from '../src';

describe('commitmentXp', () => {
  it('pays more per block for bigger commitments', () => {
    expect(commitmentXp(30, 0)).toBe(100);
    expect(commitmentXp(60, 0)).toBe(220);
    expect(commitmentXp(90, 0)).toBe(360);
    expect(commitmentXp(120, 0)).toBe(520);
  });

  it('applies a capped streak bonus', () => {
    expect(commitmentXp(30, 5)).toBe(110);
    expect(commitmentXp(30, 100)).toBe(130);
  });
});

describe('settleGoalDay', () => {
  it('rewards success and overtime', () => {
    const r = settleGoalDay({ targetMinutes: 60, studiedMinutes: 125, streak: 0 });
    expect(r.success).toBe(true);
    expect(r.overtimeBlocks).toBe(2);
    expect(r.xpDelta).toBe(220 + 2 * 50);
    expect(r.hpDelta).toBe(10);
  });

  it('gives no partial credit and damages per missed block', () => {
    const r = settleGoalDay({ targetMinutes: 120, studiedMinutes: 100, streak: 3 });
    expect(r.success).toBe(false);
    expect(r.xpDelta).toBe(0);
    expect(r.missedBlocks).toBe(1);
    expect(r.hpDelta).toBe(-25);
  });

  it('hits hardest when nothing was done', () => {
    const r = settleGoalDay({ targetMinutes: 120, studiedMinutes: 0, streak: 0 });
    expect(r.hpDelta).toBe(-(10 + 15 * 4));
  });
});

describe('distractionDamage', () => {
  it('scales with context and caps per event', () => {
    expect(distractionDamage(5, 'in_session')).toBe(10);
    expect(distractionDamage(5, 'before_quota')).toBe(5);
    expect(distractionDamage(5, 'free')).toBe(0);
    expect(distractionDamage(500, 'in_session')).toBe(60);
  });
});
