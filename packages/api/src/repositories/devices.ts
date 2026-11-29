import type { SupabaseClient } from '@supabase/supabase-js';
import type { DevicePlatform } from '@rpg/core';
import { unwrap } from '../errors';

export function createDeviceRepository(sb: SupabaseClient) {
  return {
    async register(platform: DevicePlatform, name: string): Promise<string> {
      return unwrap<string>(await sb.rpc('register_device', { p_platform: platform, p_name: name }));
    },

    /** Shown to the user once (for the iOS Shortcuts webhook). Do not persist or log it. */
    async issueIngestToken(deviceId: string): Promise<string> {
      return unwrap<string>(await sb.rpc('issue_ingest_token', { p_device: deviceId }));
    },

    async revoke(deviceId: string): Promise<void> {
      unwrap(await sb.rpc('revoke_device', { p_device: deviceId }));
    },

    async ping(deviceId: string, osShutdown = false): Promise<void> {
      unwrap(await sb.rpc('device_ping', { p_device: deviceId, p_os_shutdown: osShutdown }));
    },
  };
}
