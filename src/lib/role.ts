// lib/role.ts
import { getValidAccessToken } from '@/lib/auth';

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';
export type Role = 'rch-customer' | 'rch-vendor' | null;

export async function fetchRole(): Promise<Role> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('unauthenticated');
  const res = await fetch(`${MCLOUD_ORIGIN}/api/mobile/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('role lookup failed');
  const role = (await res.json()).user?.role;
  return role === 'rch-customer' || role === 'rch-vendor' ? role : null;
}

export function routeForRole(role: Role) {
  if (role === 'rch-customer') return '/buy';
  if (role === 'rch-vendor') return '/deliver/dashboard';
  return '/role-picker'; // whatever your picker route is
}

