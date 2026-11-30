import { execFileSync } from 'node:child_process';
import type { UpdateGroup } from './ship-logic.ts';

export const BRANCH = 'production';

/** Runs the EAS CLI (installed by expo/expo-github-action in CI) and returns stdout. */
export function eas(args: string[]): string {
  return execFileSync('eas', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });
}

/** Parses `eas update:list --branch <b> --json` output, newest first. */
export function toUpdateGroups(json: unknown): UpdateGroup[] {
  const page = (json as { currentPage?: unknown[] } | null)?.currentPage ?? [];
  return page.map((raw) => {
    const u = raw as { group?: unknown; runtimeVersion?: unknown; rolloutPercentage?: unknown };
    if (typeof u.group !== 'string' || typeof u.runtimeVersion !== 'string') {
      throw new Error(`Unexpected eas update:list entry (needs group and runtimeVersion): ${JSON.stringify(raw)}`);
    }
    return {
      group: u.group,
      runtimeVersion: u.runtimeVersion,
      rolloutPercentage: typeof u.rolloutPercentage === 'number' ? u.rolloutPercentage : null,
    };
  });
}

/** The newest 50 update groups on the production branch. */
export function listProductionUpdates(): UpdateGroup[] {
  return toUpdateGroups(JSON.parse(eas(['update:list', '--branch', BRANCH, '--limit', '50', '--json', '--non-interactive'])));
}
