/**
 * Port every platform tracker implements (iOS Screen Time, Android UsageStats,
 * Windows foreground watcher, ...). Apps depend on this interface only, so
 * adding a platform never touches game code.
 */

/** One continuous stretch of a single app in the foreground. */
export interface ActivitySegment {
  /** Normalized key, see app-key.ts. Never contains window titles or URLs. */
  appKey: string;
  startedAt: string; // ISO-8601
  endedAt: string; // ISO-8601
}

export type TrackerPermission = 'granted' | 'denied' | 'not_determined' | 'unsupported';

export interface ActivityTracker {
  /** e.g. "ios-screentime", "ios-shortcuts", "android-usagestats", "windows-foreground" */
  readonly kind: string;
  permissionStatus(): Promise<TrackerPermission>;
  requestPermission(): Promise<TrackerPermission>;
  start(onSegment: (segment: ActivitySegment) => void): Promise<void>;
  stop(): Promise<void>;
}
