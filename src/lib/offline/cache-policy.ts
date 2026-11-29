// How long a saved response may be shown without asking mcloud again. Pull-to-refresh, any
// successful change, reconnecting and incoming pushes all make every saved response stale at once
// (markAllStale), so these only decide how often plain screen visits reach the network.
const MIN = 60_000;

export function maxAgeFor(path: string): number {
  if (path.startsWith('/reach/areas')) return 12 * 60 * MIN; // areas change a few times a year
  if (/\/orders(\/|\?|$)/.test(path)) return 30_000; // orders move fast; pushes also mark them stale
  if (path === '/me' || path === '/reach/vendor/me' || path === '/reach/shop/me') return 10 * MIN;
  return 2 * MIN;
}

let staleBefore = 0;

/** Every saved response older than now must be fetched again (it is still used when offline). */
export function markAllStale(): void {
  staleBefore = Date.now();
}

export function isFresh(savedAt: number, path: string, now = Date.now()): boolean {
  return savedAt > staleBefore && now - savedAt < maxAgeFor(path);
}
