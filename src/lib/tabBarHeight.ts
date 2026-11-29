import { useEffect, useSyncExternalStore } from 'react';

// The seller tab bar's measured height (bottom inset included), so overlays drawn outside the tab
// navigator (the offline pill) can sit above it. 0 until a tab screen has reported it.
let height = 0;
const listeners = new Set<() => void>();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useTabBarHeight(): number {
  return useSyncExternalStore(subscribe, () => height);
}

/** Called from inside a tab screen with useBottomTabBarHeight(). */
export function useReportTabBarHeight(h: number): void {
  useEffect(() => {
    if (h === height) return;
    height = h;
    listeners.forEach((l) => l());
  }, [h]);
}

/** Seller tab routes, which have the tab bar along the bottom. Buyer screens have none. */
export function isSellerTabRoute(pathname: string): boolean {
  return /^\/deliver\/(orders|products|store|account)\/?$/.test(pathname);
}
