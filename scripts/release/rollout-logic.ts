// What the manual "OTA rollout" workflow does. Pure; scripts/release/rollout.ts runs the EAS commands.
// Lists are newest first, as `eas update:list` returns them.
import { isPartial, type UpdateGroup } from './ship-logic.ts';

export type RollbackPlan =
  | { kind: 'revert'; group: string }
  | { kind: 'republish'; group: string }
  | { kind: 'embedded'; runtimeVersion: string };

/** The newest update group still at a partial rollout, to widen to everyone. */
export function planComplete(updates: UpdateGroup[]): { group: string } | null {
  const partial = updates.find(isPartial);
  return partial ? { group: partial.group } : null;
}

/**
 * Undo the newest update (its runtime only): revert it while its rollout is partial; once everyone has it,
 * republish the update before it on the same runtime, or fall back to the bundle embedded in the store build.
 */
export function planRollback(updates: UpdateGroup[]): RollbackPlan | null {
  const [newest, ...older] = updates;
  if (!newest) return null;
  if (isPartial(newest)) return { kind: 'revert', group: newest.group };
  const previous = older.find((u) => u.runtimeVersion === newest.runtimeVersion);
  return previous
    ? { kind: 'republish', group: previous.group }
    : { kind: 'embedded', runtimeVersion: newest.runtimeVersion };
}
