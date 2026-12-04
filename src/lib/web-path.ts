// The handoff signs the browser in on mcloud.co.ke and then redirects to a path on that site, so a link
// the API gives as an absolute URL (store settings live on app.mcloud.co.ke) is handed off as its path.
// mcloud.co.ke forwards /org/<org>/<store>/settings/* to the storefront, and the session cookie is shared
// across *.mcloud.co.ke, so the person lands on the same page signed in.

const MCLOUD_HOSTS = new Set(['mcloud.co.ke', 'app.mcloud.co.ke']);

/** The path (with query) of an mcloud URL, or null for any other site or an unreadable URL. */
export function webPathFromUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || !MCLOUD_HOSTS.has(parsed.hostname)) return null;
  return `${parsed.pathname}${parsed.search}`;
}
