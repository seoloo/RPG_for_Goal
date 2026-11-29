/**
 * Async key/value store for the auth session. Each app injects a secure
 * implementation (iOS Keychain / Android Keystore via expo-secure-store,
 * Windows Credential Manager via the Tauri keyring commands).
 */
export interface SecureStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Secure stores cap value size (SecureStore ~2 KB, Windows Credential Manager
 * 2.5 KB) while a Supabase session can be larger. This splits values into chunks.
 */
export function createChunkedStorage(inner: SecureStorage, chunkSize = 1800): SecureStorage {
  const countKey = (key: string) => `${key}.n`;
  const chunkKey = (key: string, i: number) => `${key}.${i}`;

  async function removeChunks(key: string): Promise<void> {
    const n = Number((await inner.getItem(countKey(key))) ?? 0);
    for (let i = 0; i < n; i += 1) await inner.removeItem(chunkKey(key, i));
    await inner.removeItem(countKey(key));
  }

  return {
    async getItem(key) {
      const raw = await inner.getItem(countKey(key));
      if (raw === null) return null;
      const n = Number(raw);
      let out = '';
      for (let i = 0; i < n; i += 1) {
        const part = await inner.getItem(chunkKey(key, i));
        if (part === null) return null; // corrupted: treat as signed out
        out += part;
      }
      return out;
    },
    async setItem(key, value) {
      await removeChunks(key);
      const n = Math.max(1, Math.ceil(value.length / chunkSize));
      for (let i = 0; i < n; i += 1) {
        await inner.setItem(chunkKey(key, i), value.slice(i * chunkSize, (i + 1) * chunkSize));
      }
      await inner.setItem(countKey(key), String(n));
    },
    async removeItem(key) {
      await removeChunks(key);
    },
  };
}
