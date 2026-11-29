import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Small per-device key-value store: Keychain/Keystore on native, localStorage
 * on the web (PWA). Not for auth tokens; those go through lib/api.ts.
 */
export function readKey(key: string): Promise<string | null> {
  return Platform.OS === 'web'
    ? Promise.resolve(globalThis.localStorage?.getItem(key) ?? null)
    : SecureStore.getItemAsync(key);
}

export function writeKey(key: string, value: string): Promise<void> {
  return Platform.OS === 'web'
    ? Promise.resolve(globalThis.localStorage?.setItem(key, value))
    : SecureStore.setItemAsync(key, value);
}
