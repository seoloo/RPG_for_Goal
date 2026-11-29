import { invoke } from '@tauri-apps/api/core';
import { createApi, type SecureStorage } from '@rpg/api';

/**
 * Auth tokens live in the OS credential store (Windows Credential Manager /
 * macOS Keychain) through narrow Rust commands, not in webview localStorage.
 */
const keyringStorage: SecureStorage = {
  getItem: (key) => invoke<string | null>('secret_get', { key }),
  setItem: (key, value) => invoke<void>('secret_set', { key, value }),
  removeItem: (key) => invoke<void>('secret_delete', { key }),
};

export const api = createApi({
  url: import.meta.env.VITE_SUPABASE_URL ?? '',
  publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
  storage: keyringStorage,
});
