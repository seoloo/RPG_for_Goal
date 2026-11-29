/**
 * Turns raw platform signals into a normalized, privacy-safe app key.
 * The raw window title is used locally to recognise sites inside a browser and
 * is then dropped: only the key ever leaves the device.
 */

const BROWSER_EXES = new Set([
  'chrome.exe',
  'msedge.exe',
  'firefox.exe',
  'whale.exe',
  'brave.exe',
  'opera.exe',
  'arc.exe',
]);

const WEB_TITLE_HINTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/youtube/i, 'web:youtube'],
  [/netflix/i, 'web:netflix'],
  [/instagram/i, 'web:instagram'],
  [/tiktok/i, 'web:tiktok'],
  [/twitch/i, 'web:twitch'],
  [/chzzk|치지직/i, 'web:chzzk'],
  [/afreeca|\bsoop\b/i, 'web:soop'],
  [/namu\.wiki|나무위키/i, 'web:namuwiki'],
  [/reddit/i, 'web:reddit'],
  [/\bx\.com\b|twitter/i, 'web:x'],
  [/webtoon|웹툰/i, 'web:webtoon'],
];

export function appKeyFromDesktop(exeName: string, windowTitle: string): string {
  const exe = exeName.trim().toLowerCase();
  if (BROWSER_EXES.has(exe)) {
    for (const [pattern, key] of WEB_TITLE_HINTS) {
      if (pattern.test(windowTitle)) return key;
    }
    return 'web:other';
  }
  return `win:${exe}`;
}

export function appKeyFromAndroidPackage(packageName: string): string {
  return `android:${packageName.trim().toLowerCase()}`;
}

/** iOS hides real app identities; keys come from the Screen Time selection or a Shortcut label. */
export function appKeyFromIosLabel(label: string): string {
  return `ios:${label.trim().toLowerCase().replace(/\s+/g, '-')}`;
}
