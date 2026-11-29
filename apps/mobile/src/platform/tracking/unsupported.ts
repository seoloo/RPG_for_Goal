import type { ActivityTracker } from '@rpg/core';

export function unsupportedTracker(kind: string): ActivityTracker {
  return {
    kind,
    permissionStatus: async () => 'unsupported',
    requestPermission: async () => 'unsupported',
    start: async () => {},
    stop: async () => {},
  };
}
