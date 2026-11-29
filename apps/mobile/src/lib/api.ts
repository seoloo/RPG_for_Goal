import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createApi, type SecureStorage } from '@rpg/api';

/** iOS Keychain / Android Keystore. Web falls back to localStorage (weaker; PWA only). */
const storage: SecureStorage =
  Platform.OS === 'web'
    ? {
        getItem: async (k) => globalThis.localStorage?.getItem(k) ?? null,
        setItem: async (k, v) => globalThis.localStorage?.setItem(k, v),
        removeItem: async (k) => globalThis.localStorage?.removeItem(k),
      }
    : {
        getItem: (k) => SecureStore.getItemAsync(k),
        setItem: (k, v) => SecureStore.setItemAsync(k, v),
        removeItem: (k) => SecureStore.deleteItemAsync(k),
      };

export const api = createApi({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
  storage,
});
