import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { shopperSignOut } from '@/lib/shopper-auth';

type Session = {
  accessToken: string;
  refreshToken: string;
};

async function saveSession(session: Session): Promise<Session> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  return session;
}

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';
const SESSION_KEY = 'reach_session'; // stores { accessToken, refreshToken }

export async function signInWithGoogle(): Promise<Session> {
  // 1. Ask mcloud for the WorkOS authorization URL
  const startRes = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/google/start`, { method: 'POST' });
  if (!startRes.ok) throw new Error('Could not start Google sign-in');
  const { url } = await startRes.json();

  // 2. Open it in a real browser context, wait for the reach:// redirect
  const redirectUri = Linking.createURL('auth-callback'); // reach://auth-callback
  const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);

  if (result.type !== 'success' || !result.url) {
    throw new Error('Sign-in was cancelled');
  }

  return handleAuthCallbackUrl(result.url);
}

export async function handleAuthCallbackUrl(url: string): Promise<Session> {
  const { queryParams } = Linking.parse(url);
  const error = queryParams?.error as string | undefined;
  const ticket = queryParams?.ticket as string | undefined;

  if (error) throw new Error(error);
  if (!ticket) throw new Error('Missing ticket in callback');

  // 3. Redeem the ticket for the real token pair
  const redeemRes = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/google/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket }),
  });
  if (!redeemRes.ok) throw new Error('That link has expired. Please try again.');
  const { accessToken, refreshToken } = await redeemRes.json();

return saveSession({ accessToken, refreshToken });;
}

export async function signInWithSpecialAccess(
  email: string,
  password: string,
): Promise<Session> {
  const response = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      typeof data?.message === 'string'
        ? data.message
        : 'Your email or password is incorrect.',
    );
  }

  if (!data?.accessToken || !data?.refreshToken) {
    throw new Error('The server returned an invalid session.');
  }

  return saveSession({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
  });
}

export async function getSession(): Promise<{ accessToken: string; refreshToken: string } | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

function decodeExp(jwt: string): number {
  const payload = JSON.parse(atob(jwt.split('.')[1]));
  return payload.exp * 1000;
}

export async function getValidAccessToken(): Promise<string | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  let { accessToken, refreshToken } = JSON.parse(raw);

  const expiresAt = decodeExp(accessToken);
  if (Date.now() < expiresAt - 30_000) return accessToken; // still valid, 30s buffer

  // expired or about to be — refresh
  const res = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    return null; // caller should route to Landing
  }
  const fresh = await res.json();
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(fresh));
  return fresh.accessToken;
}

/** Everything this device remembers about who is signed in. The access token is short-lived and the
 * refresh token is dropped with it, so after this nothing here can call the API again. */
export async function signOut(): Promise<void> {
  await Promise.all([
    shopperSignOut(),
    ...[SESSION_KEY, 'reach_role', 'reach_courier_session'].map((k) => SecureStore.deleteItemAsync(k).catch(() => {})),
  ]);
}
