// Where tapping a push opens the app. The server sets `data.type` (mcloud apps/web/lib/reach/notify.ts);
// any push may also carry `data.path`, an in-app route such as "/buy/store/mama-mboga", which wins.
// Unknown pushes just open the app where it was.
const BY_TYPE: Record<string, string> = {
  order: '/deliver/dashboard', // a paid order to deliver
  listing: '/deliver/dashboard', // approved / sent back / paused: the dashboard banner explains
  payout: '/deliver/dashboard', // earnings are on the dashboard
  review: '/admin/stores', // a store asked to be listed
};

export function routeForPush(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const { path, type } = data as { path?: unknown; type?: unknown };
  // Only in-app paths: never a full URL, never "//host" (which some routers treat as external).
  if (typeof path === 'string' && /^\/(?!\/)[\w\-/[\]?=&.%]*$/.test(path)) return path;
  return typeof type === 'string' ? (BY_TYPE[type] ?? null) : null;
}
