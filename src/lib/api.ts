// lib/api.ts
import { getValidAccessToken } from '@/lib/auth';
import { isFresh, markAllStale } from '@/lib/offline/cache-policy';
import { net } from '@/lib/offline/net';
import { CACHE_PREFIX, offlineStore } from '@/lib/offline/store';
import { getShopperAccessToken, shopperSignOut } from '@/lib/shopper-auth';

const ORIGIN = 'https://mcloud.co.ke';
const TIMEOUT_MS = 15_000;

/** mcloud could not be reached (no connection, timeout, or the session service is down). */
export class OfflineError extends Error {
  constructor() {
    super('Can’t reach Reach right now. Check your connection and try again.');
    this.name = 'OfflineError';
  }
}

/** Failures that mean "the request never got an answer", as opposed to the server saying no. */
export function isOffline(e: unknown): boolean {
  return e instanceof OfflineError || e instanceof TypeError || (e instanceof Error && e.name === 'AbortError');
}

type Saved = { at: number; data: unknown };

/**
 * Every API call goes through here. Reads (GET) are saved on the device and answered from that
 * copy while it is fresh (see cache-policy.ts), and from any saved copy when mcloud can't be
 * reached, so screens keep working offline. Pass `cache: 'no-store'` for reads that must be live
 * (payment polling). Writes need the network: they fail fast offline, and on success mark every
 * saved read stale so the next visit shows the change.
 */
async function call<T>(
  scope: 'w' | 's',
  getToken: () => Promise<string | null>,
  path: string,
  init: RequestInit,
  onUnauthorized?: () => Promise<void>,
): Promise<T> {
  const read = (init.method ?? 'GET').toUpperCase() === 'GET';
  const live = init.cache === 'no-store';
  const key = `${CACHE_PREFIX}${scope}:${path}`;

  let saved: Saved | null = null;
  if (read && !live) {
    saved = await offlineStore.get<Saved>(key);
    if (saved && (isFresh(saved.at, path) || !net.isOnline())) return saved.data as T;
  }
  if (!read && !net.isOnline()) throw new OfflineError();

  try {
    const token = await getToken();
    if (!token) throw new Error('unauthenticated');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const { cache: _cache, ...rest } = init;
    let res: Response;
    try {
      res = await fetch(`${ORIGIN}/api/mobile${path}`, {
        ...rest,
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init.headers },
      });
    } finally {
      clearTimeout(timer);
    }
    net.reportSuccess();

    const data = await res.json().catch(() => null);
    if (res.status === 401 && onUnauthorized) {
      await onUnauthorized();
      throw new Error('unauthenticated');
    }
    if (!res.ok) throw new Error(data?.error ?? data?.message ?? `Request failed (${res.status})`);

    if (read) offlineStore.set(key, { at: Date.now(), data } satisfies Saved);
    else markAllStale();
    return data as T;
  } catch (e) {
    if (!isOffline(e)) throw e;
    net.reportFailure();
    if (saved) return saved.data as T;
    throw new OfflineError();
  }
}

/** Sellers and Reach admins (WorkOS). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  return call<T>('w', getValidAccessToken, path, init);
}

/** Shoppers (Supabase). A rejected token signs the shopper out, so the app shows sign-in. */
export async function shopApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  return call<T>('s', getShopperAccessToken, path, init, shopperSignOut);
}

/** Catalog reads both sides use (areas): the shopper's token when signed in as one, else WorkOS. */
export async function catalogApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const shopper = await getShopperAccessToken().catch(() => null);
  return shopper ? call<T>('s', async () => shopper, path, init) : api<T>(path, init);
}
