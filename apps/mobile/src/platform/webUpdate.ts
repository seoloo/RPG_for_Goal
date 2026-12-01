import { Platform } from 'react-native';

/**
 * Keeps the PWA on the deployed build.
 *
 * The iPhone home-screen app is not reloaded when it is reopened from the app
 * switcher, so it can keep running an old build for days. Screens are loaded
 * lazily as hashed chunks, and after a deploy the old chunks are gone: the host
 * answers with index.html, which the browser refuses to run, and the screen
 * stays white. So: when the app comes back to the screen, compare the entry
 * script of the live index.html with the one running and reload if they differ.
 */

const ENTRY_RE = /\/_expo\/static\/js\/web\/entry-[0-9a-f]+\.js/;
const MIN_CHECK_INTERVAL_MS = 30_000;
const RELOAD_GUARD_KEY = 'rpg-update-reloaded-at';
const RELOAD_GUARD_MS = 60_000;

const isWeb = Platform.OS === 'web' && typeof document !== 'undefined';

function runningEntry(): string | null {
  for (const s of Array.from(document.scripts)) {
    const m = ENTRY_RE.exec(s.src);
    if (m) return m[0];
  }
  return null; // dev server: nothing to compare
}

/**
 * Reloads the page unless it already did so in the last minute, so a broken
 * deploy cannot put the app into a reload loop. Returns false when it held back.
 */
export function reloadOnce(): boolean {
  if (!isWeb) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) ?? 0);
    if (Date.now() - last < RELOAD_GUARD_MS) return false;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // Storage blocked: reload anyway, the user asked for a working screen.
  }
  window.location.reload();
  return true;
}

async function checkForUpdate(current: string): Promise<void> {
  try {
    const res = await fetch('/', { cache: 'no-store' });
    if (!res.ok) return;
    const live = ENTRY_RE.exec(await res.text())?.[0];
    if (live && live !== current) reloadOnce();
  } catch {
    // Offline: try again next time the app is shown.
  }
}

/** Starts watching for new deploys. Returns the cleanup function. */
export function watchForUpdates(): () => void {
  if (!isWeb) return () => {};
  const current = runningEntry();
  if (!current) return () => {};

  let lastCheck = 0;
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (now - lastCheck < MIN_CHECK_INTERVAL_MS) return;
    lastCheck = now;
    void checkForUpdate(current);
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onVisible);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', onVisible);
  };
}
