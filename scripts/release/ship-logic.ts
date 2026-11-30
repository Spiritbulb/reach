// Decides how a release ships: an over-the-air update to the store build that matches the native fingerprint,
// or a new store build when no build exists for it yet. Pure; scripts/release/ship.ts does the I/O.

/** One update group on the production branch. Lists of these are newest first, as `eas update:list` returns them. */
export type UpdateGroup = {
  group: string;
  runtimeVersion: string;
  /** null when the update is not a rollout (everyone gets it). */
  rolloutPercentage: number | null;
};

export type ShipPlan = { path: 'build' } | { path: 'ota'; rollout: 20 | 100 } | { path: 'blocked'; reason: string };

export const NORMAL_ROLLOUT = 20;
export const CRITICAL_ROLLOUT = 100;

/** True when any commit in the release carries the footer `Critical-Update: yes` (any case, own line). */
export function isCritical(commitBodies: string[]): boolean {
  return commitBodies.some((body) => /^critical-update:\s*yes\s*$/im.test(body));
}

export function isPartial(u: UpdateGroup): boolean {
  return u.rolloutPercentage !== null && u.rolloutPercentage > 0 && u.rolloutPercentage < 100;
}

export function planShip(i: { hash: string; hasNativeTag: boolean; critical: boolean; updates: UpdateGroup[] }): ShipPlan {
  if (!i.hasNativeTag) return { path: 'build' };
  if (i.updates.some((u) => u.runtimeVersion === i.hash && isPartial(u))) {
    return {
      path: 'blocked',
      reason:
        "An OTA rollout is still partial for this build. Run 'Complete OTA rollout' or 'Roll back', then 'Retry ship' for this release.",
    };
  }
  return { path: 'ota', rollout: i.critical ? CRITICAL_ROLLOUT : NORMAL_ROLLOUT };
}
