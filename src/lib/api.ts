// lib/api.ts
import { getValidAccessToken } from '@/lib/auth';
import { getShopperAccessToken, shopperSignOut } from '@/lib/shopper-auth';

const ORIGIN = 'https://mcloud.co.ke';

async function call<T>(token: string | null, path: string, init: RequestInit, onUnauthorized?: () => Promise<void>): Promise<T> {
  if (!token) throw new Error('unauthenticated');

  const res = await fetch(`${ORIGIN}/api/mobile${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });
  const data = await res.json().catch(() => null);
  if (res.status === 401 && onUnauthorized) {
    await onUnauthorized();
    throw new Error('unauthenticated');
  }
  if (!res.ok) throw new Error(data?.error ?? data?.message ?? `Request failed (${res.status})`);
  return data as T;
}

/** Sellers and Reach admins (WorkOS). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  return call<T>(await getValidAccessToken(), path, init);
}

/** Shoppers (Supabase). A rejected token signs the shopper out, so the app shows sign-in. */
export async function shopApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  return call<T>(await getShopperAccessToken(), path, init, shopperSignOut);
}

/** Catalog reads both sides use (areas): the shopper's token when signed in as one, else WorkOS. */
export async function catalogApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const shopper = await getShopperAccessToken();
  return shopper ? call<T>(shopper, path, init) : api<T>(path, init);
}
