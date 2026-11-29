import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { parseAuthCallback, redeemErrorMessage, toBase64Url } from '@/lib/pkce';
import { offlineStore } from '@/lib/offline/store';
import { shopperSignOut } from '@/lib/shopper-auth';

type Session = {
  accessToken: string;
  refreshToken: string;
};

// Module-level state that belongs to one account (seller tabs' store role, the Orders badge)
// subscribes here and resets whenever a session starts or ends, whichever screen caused it. A
// listener instead of imports: those modules reach auth.ts through api.ts, so importing them back
// would be a cycle.
const sessionListeners = new Set<() => void>();

/** Runs `listener` on every sign-in and sign-out. Returns an unsubscribe function. */
export function onSessionChange(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function sessionChanged(): void {
  sessionListeners.forEach((l) => l());
}

/** A new sign-in: forget whatever the last account had saved for offline use. */
async function saveSession(session: Session): Promise<Session> {
  await offlineStore.clearResponses();
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  sessionChanged();
  return session;
}

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';
const SESSION_KEY = 'reach_session'; // stores { accessToken, refreshToken }

const SPIRITBULB_LOGIN = 'https://spiritb.uk/go/reach';
const CALLBACK_URL = 'reach://auth-callback';

/** Sign in through spiritb.uk. Resolves null when the person closes the browser without finishing. */
export async function signInWithSpiritbulb(): Promise<Session | null> {
  // PKCE: only this app instance holds the verifier, so a ticket intercepted on the way back is useless.
  const verifier = toBase64Url(bytesToBase64(Crypto.getRandomBytes(32)));
  const challenge = toBase64Url(
    await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
      encoding: Crypto.CryptoEncoding.BASE64,
    }),
  );

  const result = await WebBrowser.openAuthSessionAsync(
    `${SPIRITBULB_LOGIN}?challenge=${challenge}`,
    CALLBACK_URL,
    { preferEphemeralSession: true },
  );
  if (result.type !== 'success') return null;

  const callback = parseAuthCallback(result.url);
  if (!callback) throw new Error("Couldn't finish signing in. Try again.");
  if ('error' in callback) {
    throw new Error(
      callback.error === 'google_failed'
        ? "Google sign-in didn't finish. Try again."
        : "Couldn't finish signing in. Try again.",
    );
  }

  let redeemRes: Response;
  try {
    redeemRes = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/handoff/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket: callback.ticket, verifier }),
    });
  } catch {
    // fetch rejects (TypeError) only when the request never got an answer.
    throw new Error("Couldn't finish signing in. Check your connection and try again.");
  }
  if (!redeemRes.ok) throw new Error(redeemErrorMessage(redeemRes.status));
  const { accessToken, refreshToken } = await redeemRes.json();

  return saveSession({ accessToken, refreshToken });
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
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
  try {
    const b64 = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b64)).exp * 1000;
  } catch {
    return 0; // unreadable: treat as expired and refresh
  }
}

// WorkOS refresh tokens are single-use: each refresh returns a new one and retires the old. Two
// refreshes racing with the same token (screens load several things at once) made the loser get a
// 401 and sign the user out. Every caller now shares one in-flight refresh.
let refreshing: Promise<string | null> | null = null;

async function refresh(refreshToken: string): Promise<string | null> {
  // A network failure throws (TypeError) and keeps the session: the caller falls back to saved data.
  const res = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (res.status === 400 || res.status === 401) {
    // The server says this session is over (revoked, expired, already used): sign in again.
    await SecureStore.deleteItemAsync(SESSION_KEY);
    await offlineStore.clearResponses();
    sessionChanged();
    return null;
  }
  // Anything else (5xx, 429) is the server's problem, not the session's: keep it and retry later.
  if (!res.ok) throw new TypeError(`Session refresh unavailable (${res.status})`);
  const fresh = (await res.json()) as Session;
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(fresh));
  return fresh.accessToken;
}

/**
 * A usable access token, refreshing it when it is about to expire. null means signed out (no
 * session, or the server rejected it). Throws when mcloud can't be reached, so callers can tell
 * "offline" from "signed out".
 */
export async function getValidAccessToken(): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  if (Date.now() < decodeExp(session.accessToken) - 60_000) return session.accessToken;

  if (!refreshing) {
    refreshing = refresh(session.refreshToken).finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

/** Everything this device remembers about who is signed in. The access token is short-lived and the
 * refresh token is dropped with it, so after this nothing here can call the API again. */
export async function signOut(): Promise<void> {
  await Promise.all([
    shopperSignOut(),
    offlineStore.clearAll(),
    ...[SESSION_KEY, 'reach_role', 'reach_courier_session'].map((k) => SecureStore.deleteItemAsync(k).catch(() => {})),
  ]);
  sessionChanged();
}
