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
        "An OTA rollout is still partial for this build. Run Actions → OTA rollout (Complete OTA rollout or Roll back), then Actions → Ship with the newest release tag.",
    };
  }
  return { path: 'ota', rollout: i.critical ? CRITICAL_ROLLOUT : NORMAL_ROLLOUT };
}

function semver(tag: string): [number, number, number] | null {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/**
 * True when `tag` is the highest vX.Y.Z tag in `tags`. Only the newest release may ship: re-shipping an older one
 * would publish stale code as the newest OTA update (the newest release already contains the older one's commits).
 */
export function isNewestRelease(tag: string, tags: string[]): boolean {
  const versions = tags.map(semver).filter((v): v is [number, number, number] => v !== null);
  if (!semver(tag) || !tags.includes(tag)) return false;
  const newest = versions.reduce((a, b) => (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0 ? a : b);
  return `v${newest.join('.')}` === tag;
}
