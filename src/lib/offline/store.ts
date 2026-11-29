import { SQLiteStorage } from 'expo-sqlite/kv-store';

// Everything the app keeps for offline use (API responses, the cart, queued actions) lives in one
// on-device SQLite key-value store. It never holds tokens (those stay in SecureStore). Every
// call swallows storage errors: a broken cache makes the app slower, never unusable.
const db = new SQLiteStorage('reach-offline');

export const CACHE_PREFIX = 'c:';

export const offlineStore = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await db.getItemAsync(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown): Promise<void> {
    try {
      await db.setItemAsync(key, JSON.stringify(value));
    } catch {
      // full disk or a closed db: the next online read fills it again
    }
  },

  async remove(key: string): Promise<void> {
    await db.removeItemAsync(key).catch(() => false);
  },

  /** Drops saved API responses (keeps the cart and queued actions). Run on every sign-in/out. */
  async clearResponses(): Promise<void> {
    try {
      const keys = await db.getAllKeysAsync();
      await Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX)).map((k) => db.removeItemAsync(k)));
    } catch {
      // ignore
    }
  },

  /** Everything, for a full sign-out. */
  async clearAll(): Promise<void> {
    await db.clearAsync().catch(() => false);
  },
};
