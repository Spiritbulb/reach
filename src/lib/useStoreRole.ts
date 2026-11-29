import { useEffect, useSyncExternalStore } from 'react';
import { ManagedStore, ReachAPI } from './reach';

// Stores this account owns or administers, shared by the seller tabs so the list is fetched once.
// Empty for staff who joined with a store key: they only run orders. Through api(), so the saved
// copy answers offline. Ownership is "one of them is this account's current Reach store".
let managed: ManagedStore[] = [];
let loaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function reload(): Promise<void> {
  if (inflight) return inflight;
  inflight = ReachAPI.vendorStores()
    .then((list) => {
      managed = list;
    })
    .catch(() => {
      // keep what we had: a failed refresh should not hide the Store tab
    })
    .finally(() => {
      loaded = true;
      inflight = null;
      listeners.forEach((l) => l());
    });
  return inflight;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useStoreRole(): { owner: boolean; managed: ManagedStore[]; reload: () => Promise<void> } {
  const list = useSyncExternalStore(subscribe, () => managed);
  useEffect(() => {
    if (!loaded) reload();
  }, []);
  return { owner: list.some((m) => m.current), managed: list, reload };
}
