import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planComplete, planRollback, runtimesWithUpdates } from './rollout-logic.ts';
import type { UpdateGroup } from './ship-logic.ts';

// Lists are newest first, as `eas update:list` returns them.
const g = (group: string, p: number | null, rt = 'h1'): UpdateGroup => ({ group, runtimeVersion: rt, rolloutPercentage: p });

test('planComplete picks the newest partial group', () => {
  assert.deepEqual(planComplete([g('b', 20), g('a', null)]), { group: 'b' });
  assert.deepEqual(planComplete([g('c', null, 'h0'), g('b', 20), g('a', 20)]), { group: 'b' });
  assert.equal(planComplete([g('a', null)]), null);
  assert.equal(planComplete([g('a', 100)]), null);
});

test('planRollback: partial newest reverts', () => {
  assert.deepEqual(planRollback([g('b', 20), g('a', null)]), { kind: 'revert', group: 'b' });
});

test('planRollback: full newest republishes previous on same runtime', () => {
  assert.deepEqual(planRollback([g('b', null), g('x', null, 'h0'), g('a', null)]), { kind: 'republish', group: 'a' });
  assert.deepEqual(planRollback([g('b', 100), g('a', null)]), { kind: 'republish', group: 'a' });
});

test('planRollback: only update on runtime goes to embedded', () => {
  assert.deepEqual(planRollback([g('b', null), g('x', null, 'h0')]), { kind: 'embedded', runtimeVersion: 'h1' });
  assert.equal(planRollback([]), null);
});

test('a runtime filter reaches the build production is on, not just the newest', () => {
  // h2 is a newer build still on Play internal; production users are on h1.
  const list = [g('c', null, 'h2'), g('b', null, 'h1'), g('a', null, 'h1')];
  assert.deepEqual(planRollback(list, 'h1'), { kind: 'republish', group: 'a' });
  assert.deepEqual(planRollback(list, 'h3'), null);
  assert.deepEqual(planComplete([g('c', 20, 'h2'), g('b', 20, 'h1')], 'h1'), { group: 'b' });
});

test('runtimesWithUpdates lists runtimes newest first, once each', () => {
  assert.deepEqual(runtimesWithUpdates([g('c', null, 'h2'), g('b', null, 'h1'), g('a', null, 'h2')]), ['h2', 'h1']);
});
