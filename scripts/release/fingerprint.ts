import { execFileSync } from 'node:child_process';

/** The Android native fingerprint (expo-updates runtime version) for the working tree, with `env` merged in. */
export function fingerprintHash(env: Record<string, string> = {}): string {
  const out = execFileSync('npx', ['expo-updates', 'fingerprint:generate', '--platform', 'android'], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 64 * 1024 * 1024,
  });
  const hash = (JSON.parse(out) as { hash?: unknown }).hash;
  if (typeof hash !== 'string') throw new Error('expo-updates fingerprint:generate printed no hash');
  return hash;
}
