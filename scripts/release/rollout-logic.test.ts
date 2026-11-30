import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planComplete, planRollback } from './rollout-logic.ts';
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
