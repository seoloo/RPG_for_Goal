import { Platform } from 'react-native';

/**
 * Keeps the PWA on the deployed build.
 *
 * The iPhone home-screen app is not reloaded when it is reopened from the app
 * switcher, so it can keep running an old build for days. Screens are loaded
 * lazily as hashed chunks, and after a deploy the old chunks are gone: the host
 * answers with index.html, which the browser refuses to run, and the screen
 * stays white. So: when the app comes back to the screen, compare the bundles
 * the live index.html loads with the ones running and reload if they differ.
 */

// The bundles index.html loads up front. Shared code lands in __common and the
// route table in entry, so together they change with every deploy that matters.
// Lazily loaded screen chunks are left out: they are added to the page later.
const BUNDLE_RE = /\/_expo\/static\/js\/web\/(?:entry|__common)-[0-9a-f]+\.js/g;

function signature(text: string): string {
  return Array.from(text.matchAll(BUNDLE_RE), (m) => m[0]).sort().join('|');
}

const MIN_CHECK_INTERVAL_MS = 30_000;
const RELOAD_GUARD_KEY = 'rpg-update-reloaded-at';
const RELOAD_GUARD_MS = 60_000;

const isWeb = Platform.OS === 'web' && typeof document !== 'undefined';

function runningSignature(): string {
  return signature(Array.from(document.scripts, (s) => s.src).join(' '));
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
    const live = signature(await res.text());
    if (live && live !== current) reloadOnce();
  } catch {
    // Offline: try again next time the app is shown.
  }
}

/** Starts watching for new deploys. Returns the cleanup function. */
export function watchForUpdates(): () => void {
  if (!isWeb) return () => {};
  const current = runningSignature();
  if (!current) return () => {}; // dev server: nothing to compare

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
