import { Platform } from 'react-native';
import type { ActivityTracker } from '@rpg/core';
import { createAndroidTracker } from './android';
import { createIosTracker } from './ios';
import { unsupportedTracker } from './unsupported';

/**
 * The single entry point the app uses for app-usage tracking.
 * Platform-specific code lives only in this folder and in ../../../modules.
 */
export function getActivityTracker(): ActivityTracker {
  switch (Platform.OS) {
    case 'ios':
      return createIosTracker();
    case 'android':
      return createAndroidTracker();
    default:
      return unsupportedTracker('web');
  }
}
