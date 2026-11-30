// What the app shows for an over-the-air update that has downloaded and is waiting for a restart.
// Routine updates apply quietly on the next cold start (a small row in Account for the impatient);
// only updates published as critical (REACH_CRITICAL_UPDATE=1, see app.config.ts) interrupt.

export type UpdatePrompt = 'none' | 'row' | 'modal';

export function updatePrompt(s: { pending: boolean; critical: boolean }): UpdatePrompt {
  if (!s.pending) return 'none';
  return s.critical ? 'modal' : 'row';
}

// The update's manifest carries the app config it was published with at extra.expoClient.
export function isCriticalManifest(manifest: unknown): boolean {
  const m = manifest as { extra?: { expoClient?: { extra?: { criticalUpdate?: unknown } } } } | undefined;
  return m?.extra?.expoClient?.extra?.criticalUpdate === true;
}
