import { useSyncExternalStore } from 'react';

// How many orders are waiting to be delivered, for the Orders tab badge. The Orders screen owns the
// orders and publishes the count here, so the tab bar never fetches them a second time.
let count = 0;
const listeners = new Set<() => void>();

export function setToDeliverCount(n: number): void {
  if (n === count) return;
  count = n;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useToDeliverCount(): number {
  return useSyncExternalStore(subscribe, () => count);
}
