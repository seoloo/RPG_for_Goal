import type { LocalDay } from './types';

/**
 * The game day a moment belongs to. A day starts at `resetHour` local time,
 * so studying at 02:00 still counts for the previous day.
 * Mirrors app_private.local_day.
 */
export function localDay(at: Date, timeZone: string, resetHour: number): LocalDay {
  const shifted = new Date(at.getTime() - resetHour * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(shifted);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Calendar days from `from` to `to` ("YYYY-MM-DD"); null when either is malformed. */
export function daysBetween(from: LocalDay, to: LocalDay): number | null {
  const at = (day: LocalDay) => {
    const [y, m, d] = day.split('-').map(Number);
    return y && m && d ? Date.UTC(y, m - 1, d) : null;
  };
  const a = at(from);
  const b = at(to);
  return a === null || b === null ? null : Math.round((b - a) / 86_400_000);
}

/** A game day ("YYYY-MM-DD") plus n calendar days; a malformed day comes back unchanged. */
export function addDays(day: LocalDay, n: number): LocalDay {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
