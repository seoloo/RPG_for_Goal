import { requireOptionalNativeModule } from 'expo';
import type { ActivityTracker } from '@rpg/core';
import { unsupportedTracker } from './unsupported';

/**
 * iOS tracking, two tiers (see docs/TRACKING_AND_PERMISSIONS.md):
 *
 * 1. Free: iOS Shortcuts automations call the `ingest-event` Edge Function
 *    when a distraction app opens. Nothing runs inside this app, so this
 *    tracker reports "unsupported" and the UI shows the Shortcuts setup guide.
 * 2. Paid developer account: the `ScreenTime` native module
 *    (modules/screen-time) uses FamilyControls + DeviceActivity.
 */
interface ScreenTimeModule {
  authorizationStatus(): Promise<'approved' | 'denied' | 'notDetermined'>;
  requestAuthorization(): Promise<'approved' | 'denied' | 'notDetermined'>;
  startMonitoring(): Promise<void>;
  stopMonitoring(): Promise<void>;
}

const toPermission = (s: 'approved' | 'denied' | 'notDetermined') =>
  s === 'approved' ? 'granted' : s === 'denied' ? 'denied' : 'not_determined';

export function createIosTracker(): ActivityTracker {
  const native = requireOptionalNativeModule<ScreenTimeModule>('ScreenTime');
  if (!native) return unsupportedTracker('ios-shortcuts');

  return {
    kind: 'ios-screentime',
    permissionStatus: async () => toPermission(await native.authorizationStatus()),
    requestPermission: async () => toPermission(await native.requestAuthorization()),
    // Threshold events are written by the DeviceActivityMonitor extension into
    // the App Group and flushed to the server by the module itself.
    start: async () => native.startMonitoring(),
    stop: async () => native.stopMonitoring(),
  };
}
