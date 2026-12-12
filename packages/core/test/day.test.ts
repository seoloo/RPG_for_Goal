import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, localDay } from '../src';

describe('localDay', () => {
  it('counts early-morning study toward the previous day', () => {
    // 2026-11-30 02:00 KST == 2026-11-29 17:00 UTC
    expect(localDay(new Date('2026-11-29T17:00:00Z'), 'Asia/Seoul', 4)).toBe('2026-11-29');
    // 2026-11-30 05:00 KST
    expect(localDay(new Date('2026-11-29T20:00:00Z'), 'Asia/Seoul', 4)).toBe('2026-11-30');
  });
});

describe('addDays', () => {
  it('crosses months and years', () => {
    expect(addDays('2026-12-07', 5)).toBe('2026-12-12');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('daysBetween', () => {
  it('counts calendar days, either way', () => {
    expect(daysBetween('2026-11-30', '2026-12-12')).toBe(12);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2026-12-12', '2026-12-10')).toBe(-2);
  });
  it('rejects malformed days', () => {
    expect(daysBetween('nope', '2026-12-12')).toBeNull();
  });
});
