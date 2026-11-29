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
