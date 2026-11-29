import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { offlineStore } from '@/lib/offline/store';

// Shoppers sign in with Supabase Auth: the same account they use on any mcloud web storefront.
// Sellers and Reach admins stay on WorkOS (lib/auth.ts). The server checks this token on
// /api/mobile/reach/shop/* (requireReachShopper).

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://qmezqxlplerfomggocfa.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

// SecureStore values over ~2KB are unreliable, and a Supabase session is bigger than that, so each
// value is split into chunks stored under `<key>.0`, `<key>.1`, … with the count under `<key>`.
const CHUNK = 1800;
const safeKey = (k: string) => k.replace(/[^A-Za-z0-9._-]/g, '_');

const chunkedSecureStore = {
  async getItem(key: string): Promise<string | null> {
    const k = safeKey(key);
    const count = Number(await SecureStore.getItemAsync(k));
    if (!count) return null;
    const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${k}.${i}`)));
    return parts.some((p) => p == null) ? null : parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const k = safeKey(key);
    await chunkedSecureStore.removeItem(key);
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, 'g')) ?? [''];
    await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(`${k}.${i}`, p)));
    await SecureStore.setItemAsync(k, String(parts.length));
  },
  async removeItem(key: string): Promise<void> {
    const k = safeKey(key);
    const count = Number(await SecureStore.getItemAsync(k)) || 0;
    await Promise.all([
      SecureStore.deleteItemAsync(k),
      ...Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${k}.${i}`)),
    ]);
  },
};

export const shopperSupabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: chunkedSecureStore,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in the foreground (Supabase's React Native guidance).
AppState.addEventListener('change', (state) => {
  if (state === 'active') shopperSupabase.auth.startAutoRefresh();
  else shopperSupabase.auth.stopAutoRefresh();
});

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Your email or password is incorrect.';
  if (/email not confirmed/i.test(message)) return 'Confirm your email first. We sent you a link.';
  if (/already registered/i.test(message)) return 'That email already has an account. Sign in instead.';
  if (/password should be at least/i.test(message)) return 'Use a password of at least 6 characters.';
  return message || 'Something went wrong. Try again.';
}

/** Returns whether the shopper is signed in now (false: they must confirm their email first). */
export async function shopperSignUp(email: string, password: string): Promise<{ signedIn: boolean }> {
  await offlineStore.clearResponses();
  const { data, error } = await shopperSupabase.auth.signUp({ email: email.trim().toLowerCase(), password });
  if (error) throw new Error(friendly(error.message));
  return { signedIn: !!data.session };
}

export async function shopperSignIn(email: string, password: string): Promise<void> {
  await offlineStore.clearResponses(); // a new account must not see the last one's saved data
  const { error } = await shopperSupabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw new Error(friendly(error.message));
}

export async function shopperResetPassword(email: string): Promise<void> {
  const { error } = await shopperSupabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
  if (error) throw new Error(friendly(error.message));
}

export async function shopperSignOut(): Promise<void> {
  await shopperSupabase.auth.signOut().catch(() => {});
  await Promise.all([offlineStore.clearResponses(), offlineStore.remove(CART_KEY)]);
}

/** Where the cart is saved (CartContext); dropped with the shopper's session. */
export const CART_KEY = 'cart';

/**
 * Whether a shopper session is saved on this device, without touching the network. Use it to
 * decide where the app opens: getShopperAccessToken() may come back empty while offline because
 * supabase-js could not refresh an expired token, even though the session is still good.
 */
export async function hasStoredShopperSession(): Promise<boolean> {
  // storageKey is supabase-js's own key for the session (sb-<project>-auth-token).
  const storageKey = (shopperSupabase.auth as unknown as { storageKey: string }).storageKey;
  return !!(await chunkedSecureStore.getItem(storageKey).catch(() => null));
}

/** A fresh access token (supabase-js refreshes it when needed), or null when signed out. */
export async function getShopperAccessToken(): Promise<string | null> {
  const { data } = await shopperSupabase.auth.getSession();
  return data.session?.access_token ?? null;
}
