import * as WebBrowser from 'expo-web-browser';
import { getSession, getValidAccessToken } from './auth';

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';

/**
 * Open a page on mcloud.co.ke already signed in, the way the merchant app does: mint a single-use
 * handoff ticket for this session, then open its redeem URL, which sets the web session cookie and
 * redirects to `path`. Opening the page directly lands on the sign-in screen, because the in-app
 * browser has no session. Any failure falls back to the plain page, so the tap still goes somewhere.
 */
export async function openOnWeb(path: string): Promise<void> {
  const plain = `${MCLOUD_ORIGIN}${path}`;
  let target = plain;
  try {
    // Refresh first if needed, then read the session: a refresh replaces the stored refresh token.
    const accessToken = await getValidAccessToken();
    const session = await getSession();
    if (accessToken && session?.refreshToken) {
      const res = await fetch(`${MCLOUD_ORIGIN}/api/mobile/auth/handoff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ refreshToken: session.refreshToken, redirectTo: path }),
      });
      const data = (await res.json().catch(() => null)) as { url?: string } | null;
      if (res.ok && data?.url) target = data.url;
    }
  } catch {
    // Offline or the mint failed: open the plain page.
  }
  await WebBrowser.openBrowserAsync(target).catch(() => {});
}
