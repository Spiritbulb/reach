// lib/role.ts
import { api } from '@/lib/api';

export type Role = 'rch-customer' | 'rch-vendor' | null;

export type Me = { role: Role; isAdmin: boolean; name: string | null };

/** Who is signed in (WorkOS). Through api(), so it is saved and still answers offline. */
export async function fetchMe(): Promise<Me> {
  const { user } = await api<{ user?: { role?: string; isAdmin?: boolean; name?: string } }>('/me');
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

