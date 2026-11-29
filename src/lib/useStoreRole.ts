import { useEffect, useSyncExternalStore } from 'react';
import { onSessionChange } from './auth';
import { ManagedStore, ReachAPI } from './reach';

// Stores this account owns or administers, shared by the seller tabs so the list is fetched once.
// Empty for staff who joined with a store key: they only run orders. Through api(), so the saved
// copy answers offline. Ownership is "one of them is this account's current Reach store".
let managed: ManagedStore[] = [];
let loaded = false;
let inflight: Promise<void> | null = null;
let generation = 0; // bumped by resetStoreRole so a fetch started for the previous account is ignored
const listeners = new Set<() => void>();

function reload(): Promise<void> {
  if (inflight) return inflight;
  const gen = generation;
  const p: Promise<void> = ReachAPI.vendorStores()
    .then((list) => {
      if (gen === generation) managed = list;
    })
    .catch(() => {
      // keep what we had: a failed refresh should not hide the Store tab
    })
    .finally(() => {
      if (gen !== generation) return;
      loaded = true;
      inflight = null;
      listeners.forEach((l) => l());
    });
  inflight = p;
  return p;
}

/** Forgets the managed stores, so the next account on this phone starts clean. Runs on every
 * sign-in and sign-out (onSessionChange). */
export function resetStoreRole(): void {
  generation++;
  managed = [];
  loaded = false;
  inflight = null;
  listeners.forEach((l) => l());
}
onSessionChange(resetStoreRole);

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
