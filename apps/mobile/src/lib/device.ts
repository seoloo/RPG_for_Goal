import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { DevicePlatform } from '@rpg/core';
import { api } from './api';

const DEVICE_KEY = 'rpg.device-id';

const read = (k: string) =>
  Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k);
const write = (k: string, v: string) =>
  Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v);

/** Registers this phone once and remembers its server-side device id. */
export async function ensureDeviceId(): Promise<string> {
  const existing = await read(DEVICE_KEY);
  if (existing) return existing;
  const platform: DevicePlatform =
    Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
  const id = await api.devices.register(platform, `${platform} phone`);
  await write(DEVICE_KEY, id);
  return id;
}
