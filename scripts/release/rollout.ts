// The manual "OTA rollout" workflow (.github/workflows/ota-rollout.yml).
// Usage: node --experimental-strip-types scripts/release/rollout.ts complete|rollback [runtime]
// runtime defaults to the newest runtime with updates; pass the one production users are on during a promotion gap.
import { BRANCH, eas, listProductionUpdates } from './eas.ts';
import { planComplete, planRollback, runtimesWithUpdates } from './rollout-logic.ts';

const action = process.argv[2];
const runtime = process.argv[3] || undefined;
const updates = listProductionUpdates();
console.log(`Runtimes with updates, newest first: ${runtimesWithUpdates(updates).join(', ') || '(none)'}`);
console.log(runtime ? `Acting on runtime ${runtime}.` : 'Acting on the newest runtime.');

if (action === 'complete') {
  const plan = planComplete(updates, runtime);
  if (!plan) {
    console.log('Nothing to do: no OTA update is at a partial rollout.');
  } else {
    console.log(`Widening update group ${plan.group} to 100%.`);
    eas(['update:edit', plan.group, '--rollout-percentage', '100', '--non-interactive']);
  }
} else if (action === 'rollback') {
  const plan = planRollback(updates, runtime);
  if (!plan) {
    console.log('Nothing to do: no updates on the production branch for that runtime.');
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
