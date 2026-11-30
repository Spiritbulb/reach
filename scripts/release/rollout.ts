// The manual "OTA rollout" workflow (.github/workflows/ota-rollout.yml).
// Usage: node --experimental-strip-types scripts/release/rollout.ts complete|rollback
import { BRANCH, eas, listProductionUpdates } from './eas.ts';
import { planComplete, planRollback } from './rollout-logic.ts';

const action = process.argv[2];
const updates = listProductionUpdates();

if (action === 'complete') {
  const plan = planComplete(updates);
  if (!plan) {
    console.log('Nothing to do: no OTA update is at a partial rollout.');
  } else {
    console.log(`Widening update group ${plan.group} to 100%.`);
    eas(['update:edit', plan.group, '--rollout-percentage', '100', '--non-interactive']);
  }
} else if (action === 'rollback') {
  const plan = planRollback(updates);
  if (!plan) {
    console.log('Nothing to do: the production branch has no updates.');
  } else if (plan.kind === 'revert') {
    console.log(`Reverting the partial rollout of update group ${plan.group}.`);
    eas(['update:revert-update-rollout', '--group', plan.group, '--message', 'Roll back', '--non-interactive']);
  } else if (plan.kind === 'republish') {
    console.log(`Republishing the previous update group ${plan.group} to everyone on its build.`);
    eas(['update:republish', '--group', plan.group, '--platform', 'android', '--message', 'Roll back', '--non-interactive']);
  } else {
    console.log(`No earlier update for runtime ${plan.runtimeVersion}: rolling back to the store build's own bundle.`);
    eas([
      'update:roll-back-to-embedded',
      '--branch', BRANCH,
      '--runtime-version', plan.runtimeVersion,
      '--platform', 'android',
      '--message', 'Roll back',
      '--non-interactive',
    ]);
  }
} else {
  console.error('usage: rollout.ts complete|rollback');
  process.exit(2);
}
