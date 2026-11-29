import { requireOptionalNativeModule } from 'expo';
import { appKeyFromAndroidPackage, type ActivityTracker } from '@rpg/core';
import { unsupportedTracker } from './unsupported';

/**
 * Android tracking via the `UsageStats` native module (modules/usage-stats):
 * UsageStatsManager for history (PACKAGE_USAGE_STATS, granted in system
 * settings) and an optional AccessibilityService for real-time detection.
 */
interface UsageStatsModule {
  hasPermission(): Promise<boolean>;
  openPermissionSettings(): Promise<void>;
  /** foreground segments since `sinceMs` */
  querySegments(sinceMs: number): Promise<Array<{ packageName: string; startMs: number; endMs: number }>>;
}

const POLL_MS = 60_000;

export function createAndroidTracker(): ActivityTracker {
  const native = requireOptionalNativeModule<UsageStatsModule>('UsageStats');
  if (!native) return unsupportedTracker('android-usagestats');

  let timer: ReturnType<typeof setInterval> | null = null;
  let since = Date.now();

  return {
    kind: 'android-usagestats',
    permissionStatus: async () => ((await native.hasPermission()) ? 'granted' : 'denied'),
    requestPermission: async () => {
      await native.openPermissionSettings();
      return (await native.hasPermission()) ? 'granted' : 'denied';
    },
    start: async (onSegment) => {
      timer = setInterval(async () => {
        const now = Date.now();
        for (const s of await native.querySegments(since)) {
          onSegment({
            appKey: appKeyFromAndroidPackage(s.packageName),
            startedAt: new Date(s.startMs).toISOString(),
            endedAt: new Date(s.endMs).toISOString(),
          });
        }
        since = now;
      }, POLL_MS);
    },
    stop: async () => {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
