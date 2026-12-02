/**
 * Last known list of app keys the server classifies as distraction today
 * (from get_blocking_state). Used to keep every other app's name on this PC:
 * activity uploads send `win:other` / `web:other` instead. The server masks
 * again on its side, so a stale or missing list never leaks a name.
 */

import { RESET_APP_KEY, STUDY_VIDEO_APP_KEY } from '@rpg/core';

const STORE_KEY = 'rpg.distraction-keys';

let keys: ReadonlySet<string> | null = load();

function load(): ReadonlySet<string> | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.every((k) => typeof k === 'string') ? new Set(parsed) : null;
  } catch {
    return null;
  }
}

export function setDistractionKeys(next: readonly string[]): void {
  keys = new Set(next);
  localStorage.setItem(STORE_KEY, JSON.stringify(next));
}

/**
 * `win:kakaotalk.exe` -> `win:other` unless it is a known distraction.
 * Uploads wait until a list is known (activity-sync), so a real distraction is
 * never masked away just because the list had not loaded yet.
 */
export function maskAppKey(appKey: string): string {
  // The reset and study-video keys name no site or title, and the server must see them.
  if (appKey === RESET_APP_KEY || appKey === STUDY_VIDEO_APP_KEY || keys?.has(appKey)) return appKey;
  const i = appKey.indexOf(':');
  return `${i < 0 ? 'app' : appKey.slice(0, i)}:other`;
}

export function hasDistractionKeys(): boolean {
  return keys !== null;
}
