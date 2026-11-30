import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toUpdateGroups } from './eas.ts';

// Shape printed by `eas update:list --branch production --json` (eas-cli 27); rolloutPercentage only on rollouts.
test('toUpdateGroups keeps order and maps a missing rolloutPercentage to null', () => {
  const json = {
    name: 'production',
    currentPage: [
      { branch: 'production', runtimeVersion: 'h1', group: 'b', rolloutPercentage: 20, platforms: 'android' },
      { branch: 'production', runtimeVersion: 'h1', group: 'a', platforms: 'android' },
    ],
  };
  assert.deepEqual(toUpdateGroups(json), [
    { group: 'b', runtimeVersion: 'h1', rolloutPercentage: 20 },
    { group: 'a', runtimeVersion: 'h1', rolloutPercentage: null },
  ]);
});

test('toUpdateGroups: a branch with no updates is an empty list', () => {
  assert.deepEqual(toUpdateGroups({ name: 'production', currentPage: [] }), []);
  assert.deepEqual(toUpdateGroups({ name: 'production' }), []);
});

test('toUpdateGroups rejects output it does not understand', () => {
  assert.throws(() => toUpdateGroups({ currentPage: [{ group: 'a' }] }), /runtimeVersion/);
});
