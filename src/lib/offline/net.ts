import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';

// Whether the app should try mcloud right now. Two signals: what the OS reports, and whether our
// last request failed to connect. A failed request counts as offline for RETRY_MS only, so a phone
// that the OS calls "connected" (captive Wi-Fi, a dead tower) is retried soon instead of forever.
const RETRY_MS = 15_000;

let osOnline = true;
let failedAt = 0;
let online = true;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<(online: boolean) => void>();

function recompute() {
  const next = osOnline && !(failedAt && Date.now() - failedAt < RETRY_MS);
  if (next === online) return;
  online = next;
  listeners.forEach((l) => l(next));
}

const reachable = (s: Network.NetworkState) => s.isConnected !== false && s.isInternetReachable !== false;

Network.getNetworkStateAsync()
  .then((s) => {
    osOnline = reachable(s);
    recompute();
  })
  .catch(() => {});

Network.addNetworkStateListener((s) => {
  osOnline = reachable(s);
  if (osOnline) failedAt = 0; // a fresh connection deserves a fresh try
  recompute();
});

export const net = {
  isOnline: () => online,

  /** A request could not reach the server (no connection, timeout). */
  reportFailure() {
    failedAt = Date.now();
    recompute();
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(recompute, RETRY_MS + 50);
  },

  /** A request reached the server, whatever it answered. */
  reportSuccess() {
    if (!failedAt) return;
    failedAt = 0;
    recompute();
  },

  /** Called with the new value on every change. Returns an unsubscribe function. */
  subscribe(listener: (online: boolean) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useOnline(): boolean {
  return useSyncExternalStore(net.subscribe, net.isOnline);
}
