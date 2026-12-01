// lib/api.ts
import { getValidAccessToken } from '@/lib/auth';
import { freshness, markAllStale, staleSince } from '@/lib/offline/cache-policy';
import { emitDataChanged } from '@/lib/offline/events';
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

// Reads of the same path already on their way (several screens and hooks ask for the profile at
// once): later callers share the first request instead of sending their own. Only a request sent
// after the last markAllStale is shared: one sent before a change may carry what the change replaced.
const inFlight = new Map<string, { at: number; p: Promise<unknown> }>();

/**
 * Every API call goes through here. Reads (GET) are saved on the device. A saved copy is used
 * without asking mcloud while it is fresh, shown at once and refreshed in the background once it
 * has aged (screens listening with useDataChanged reload when the new copy differs), and used
 * whatever its age when mcloud can't be reached, so screens keep working offline (see
 * cache-policy.ts). Pass `cache: 'no-store'` for reads that must be live (payment polling). Writes
 * need the network: they fail fast offline, and on success mark every saved read stale so the next
 * visit waits for the change.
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
  const send = () => request<T>(key, read, getToken, path, init, onUnauthorized);

  if (!read) {
    if (!net.isOnline()) throw new OfflineError();
    return send();
  }
  if (live) return send();

  const saved = await offlineStore.get<Saved>(key);
  if (saved) {
    if (!net.isOnline()) return saved.data as T;
    const state = freshness(saved.at, path);
    if (state === 'fresh') return saved.data as T;
    if (state === 'refresh') {
      shared(key, send)
        .then((data) => {
          if (JSON.stringify(data) !== JSON.stringify(saved.data)) emitDataChanged();
        })
        .catch(() => {}); // the saved copy stays on screen; the next visit tries again
      return saved.data as T;
    }
  }
  try {
    return await shared(key, send);
  } catch (e) {
    if (saved && isOffline(e)) return saved.data as T;
    throw e;
  }
}

function shared<T>(key: string, send: () => Promise<T>): Promise<T> {
  const current = inFlight.get(key);
  if (current && current.at > staleSince()) return current.p as Promise<T>;
  const entry = { at: Date.now(), p: send() as Promise<unknown> };
  entry.p = entry.p.finally(() => {
    if (inFlight.get(key) === entry) inFlight.delete(key);
  });
  inFlight.set(key, entry);
  return entry.p as Promise<T>;
}

/** One request to mcloud. Saves a read's answer; a write's success marks every saved read stale. */
async function request<T>(
  key: string,
  read: boolean,
  getToken: () => Promise<string | null>,
  path: string,
  init: RequestInit,
  onUnauthorized?: () => Promise<void>,
): Promise<T> {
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
