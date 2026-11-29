/** Standard base64 to base64url, without padding. */
export function toBase64Url(b64: string): string {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const CALLBACK = 'reach://auth-callback';

/** What spiritb.uk sent back to the app: a ticket, an error code, or nothing we recognise. */
export function parseAuthCallback(url: string): { ticket: string } | { error: string } | null {
  if (!url.startsWith(CALLBACK)) return null;
  const rest = url.slice(CALLBACK.length);
  if (rest !== '' && rest[0] !== '?' && rest[0] !== '/' && rest[0] !== '#') return null;
  const q = rest.indexOf('?');
  if (q === -1) return null;
  const hash = rest.indexOf('#', q);
  const params = new URLSearchParams(rest.slice(q + 1, hash === -1 ? undefined : hash));
  const ticket = params.get('ticket');
  if (ticket) return { ticket };
  const error = params.get('error');
  if (error) return { error };
  return null;
}

/** What a failed ticket redeem means to the person: a busy or broken server vs a used or expired link. */
export function redeemErrorMessage(status: number): string {
  if (status === 429 || status >= 500) return "Couldn't finish signing in. Try again.";
  return 'That link has expired. Please try again.';
}
