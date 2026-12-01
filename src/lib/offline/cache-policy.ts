// How long a saved response may be shown without asking mcloud again. Pull-to-refresh, any
// successful change, reconnecting and incoming pushes all make every saved response stale at once
// (markAllStale), so these only decide how often plain screen visits reach the network.
const MIN = 60_000;

// Past its max age but younger than this, a saved response is shown at once and refreshed in the
// background (the screen updates when the new copy differs). Older than this, the screen waits.
const SHOW_WHILE_REFRESHING_MS = 24 * 60 * MIN;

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

/** When saved responses were last marked stale (0: never). */
export function staleSince(): number {
  return staleBefore;
}

/**
 * What to do with a saved response when online:
 * - 'fresh': use it, no request;
 * - 'refresh': use it now and fetch a new copy in the background (it has only aged);
 * - 'wait': fetch and wait. Marked stale (pull-to-refresh, a change, a push, reconnecting) means the
 *   person expects what is on the server now, so the old copy is not shown first.
 */
export function freshness(savedAt: number, path: string, now = Date.now(), stale = staleBefore): 'fresh' | 'refresh' | 'wait' {
  if (savedAt <= stale) return 'wait';
  const age = now - savedAt;
  if (age < maxAgeFor(path)) return 'fresh';
  return age < SHOW_WHILE_REFRESHING_MS ? 'refresh' : 'wait';
}
