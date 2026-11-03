// lib/role.ts
import { getValidAccessToken } from '@/lib/auth';

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';
export type Role = 'rch-customer' | 'rch-vendor' | null;

export type Me = { role: Role; isAdmin: boolean; name: string | null };

export async function fetchMe(): Promise<Me> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('unauthenticated');
  const res = await fetch(`${MCLOUD_ORIGIN}/api/mobile/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('role lookup failed');
  const user = (await res.json()).user;
  const role = user?.role;
  return {
    role: role === 'rch-customer' || role === 'rch-vendor' ? role : null,
    isAdmin: user?.isAdmin === true,
    name: typeof user?.name === 'string' ? user.name : null,
  };
}

export async function fetchRole(): Promise<Role> {
  return (await fetchMe()).role;
}

// Shopping now uses an email account (Supabase), not this WorkOS session. A WorkOS account that
// was a buyer is sent to shopper sign-in; signing in with the same email links their old orders.
const SHOPPER_SIGN_IN = '/shop-auth/sign-in?moved=1';

/** Where each remembered role lands. 'admin' is the Reach admin view (platform admins only). */
export const ROLE_ROUTES: Record<string, string> = {
  'rch-vendor': '/deliver/dashboard',
  'rch-customer': SHOPPER_SIGN_IN,
  admin: '/admin',
};

export const ROLE_ROUTE_KEYS: Record<'rch-customer' | 'rch-vendor', string> = {
  'rch-customer': SHOPPER_SIGN_IN,
  'rch-vendor': '/deliver/dashboard',
};

export function routeForRole(role: Role) {
  if (role === 'rch-customer') return SHOPPER_SIGN_IN;
  if (role === 'rch-vendor') return '/deliver/dashboard';
  return '/role-picker'; // whatever your picker route is
}

