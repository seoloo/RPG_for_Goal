import { Platform } from 'react-native';
import type { DevicePlatform } from '@rpg/core';
import { readKey, writeKey } from '@/platform/kv';
import { api } from './api';

const DEVICE_KEY = 'rpg.device-id';

/** Registers this phone once and remembers its server-side device id. */
export async function ensureDeviceId(): Promise<string> {
  const existing = await readKey(DEVICE_KEY);
  if (existing) return existing;
  const platform: DevicePlatform =
    Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
  const id = await api.devices.register(platform, `${platform} phone`);
  await writeKey(DEVICE_KEY, id);
  return id;
}
