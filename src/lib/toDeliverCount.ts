import { useSyncExternalStore } from 'react';
import { onSessionChange } from './auth';

// How many orders are waiting to be delivered, for the Orders tab badge. The Orders screen owns the
// orders and publishes the count here, so the tab bar never fetches them a second time.
let count = 0;
const listeners = new Set<() => void>();

export function setToDeliverCount(n: number): void {
  if (n === count) return;
  count = n;
  listeners.forEach((l) => l());
}

/** Clears the badge, so the next account doesn't inherit it. Runs on every sign-in and sign-out
 * (onSessionChange). */
export function resetToDeliverCount(): void {
  setToDeliverCount(0);
}
onSessionChange(resetToDeliverCount);

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useToDeliverCount(): number {
  return useSyncExternalStore(subscribe, () => count);
}
