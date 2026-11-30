// What the manual "OTA rollout" workflow does. Pure; scripts/release/rollout.ts runs the EAS commands.
// Lists are newest first, as `eas update:list` returns them.
import { isPartial, type UpdateGroup } from './ship-logic.ts';

export type RollbackPlan =
  | { kind: 'revert'; group: string }
  | { kind: 'republish'; group: string }
  | { kind: 'embedded'; runtimeVersion: string };

/** Runtimes (one per store build) that have updates, newest first. */
export function runtimesWithUpdates(updates: UpdateGroup[]): string[] {
  return [...new Set(updates.map((u) => u.runtimeVersion))];
}

function onRuntime(updates: UpdateGroup[], runtime?: string): UpdateGroup[] {
  return runtime ? updates.filter((u) => u.runtimeVersion === runtime) : updates;
}

/** The newest update group still at a partial rollout (on `runtime`, when given), to widen to everyone. */
export function planComplete(updates: UpdateGroup[], runtime?: string): { group: string } | null {
  const partial = onRuntime(updates, runtime).find(isPartial);
  return partial ? { group: partial.group } : null;
}

/**
 * Undo the newest update on `runtime` (default: the newest runtime with updates): revert it while its rollout is
 * partial; once everyone has it, republish the update before it on the same runtime, or fall back to the bundle
 * embedded in the store build. Pass the runtime of the build production users are on when a newer build is
 * still on Play internal.
 */
export function planRollback(updates: UpdateGroup[], runtime?: string): RollbackPlan | null {
  const [newest, ...older] = onRuntime(updates, runtime);
  if (!newest) return null;
  if (isPartial(newest)) return { kind: 'revert', group: newest.group };
  const previous = older.find((u) => u.runtimeVersion === newest.runtimeVersion);
  return previous
    ? { kind: 'republish', group: previous.group }
    : { kind: 'embedded', runtimeVersion: newest.runtimeVersion };
}
