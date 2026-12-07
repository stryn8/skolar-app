// Storage for the Supabase session, encrypted by the Android Keystore (expo-secure-store).
// A session (two tokens plus user details) is larger than SecureStore should hold in one
// entry (about 2 KB), so values are split into chunks: `key.n` holds the chunk count and
// `key.0`, `key.1`, ... the parts.
import * as SecureStore from 'expo-secure-store';

const CHUNK = 1800;
// SecureStore keys may only use letters, digits, ".", "-" and "_".
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

async function removeChunks(key: string): Promise<void> {
  const count = Number((await SecureStore.getItemAsync(`${key}.n`)) ?? 0);
  await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)));
  await SecureStore.deleteItemAsync(`${key}.n`);
}

export const secureStorage = {
  async getItem(rawKey: string): Promise<string | null> {
    const key = safe(rawKey);
    const count = Number((await SecureStore.getItemAsync(`${key}.n`)) ?? 0);
    if (!count) return null;
    const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)));
    // A missing part means a half-written value; treat it as absent.
    return parts.every((p) => p !== null) ? parts.join('') : null;
  },

  async setItem(rawKey: string, value: string): Promise<void> {
    const key = safe(rawKey);
    await removeChunks(key);
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, 'g')) ?? [''];
    await Promise.all(parts.map((part, i) => SecureStore.setItemAsync(`${key}.${i}`, part)));
    await SecureStore.setItemAsync(`${key}.n`, String(parts.length));
  },

  async removeItem(rawKey: string): Promise<void> {
    await removeChunks(safe(rawKey));
  },
};
