// lib/api.ts
import { getValidAccessToken } from '@/lib/auth';

const ORIGIN = 'https://mcloud.co.ke';

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getValidAccessToken();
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
  if (!res.ok) throw new Error(data?.error ?? data?.message ?? `Request failed (${res.status})`);
  return data as T;
}