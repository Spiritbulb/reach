/**
 * Pulls a store key out of whatever was scanned or pasted: the bare key, a message around it, or a
 * link with ?key=. Store keys look like RCH-ABCD-EFGH-JKMN; older ones like E874-0421. Returns the key
 * upper-cased, or null when the text holds nothing key-shaped (so a random QR code is just ignored).
 */
export function extractStoreKey(text: string): string | null {
  const t = text.trim().toUpperCase();
  const modern = /RCH(?:-[A-Z0-9]{4}){3}/.exec(t);
  if (modern) return modern[0];
  const fromLink = /[?&]KEY=([A-Z0-9-]{6,40})/.exec(t);
  if (fromLink) return fromLink[1];
  const legacy = /^[A-F0-9]{4}-\d{4}$/.exec(t);
  return legacy ? legacy[0] : null;
}
