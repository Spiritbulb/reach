import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCritical, isNewestRelease, planShip, type UpdateGroup } from './ship-logic.ts';

test('isCritical: footer, any case and spacing', () => {
  assert.equal(isCritical(['fix: x\n\nCritical-Update: yes']), true);
  assert.equal(isCritical(['fix: x\n\ncritical-update:   Yes  ']), true);
  assert.equal(isCritical(['fix: x\n\nCritical-Update: no']), false);
  assert.equal(isCritical(['fix: mention Critical-Update: yes inline']), false);
  assert.equal(isCritical([]), false);
});

const u = (p: number | null, rt = 'h1'): UpdateGroup => ({
  group: 'g',
  runtimeVersion: rt,
  rolloutPercentage: p,
});

test('planShip: new fingerprint builds', () => {
  assert.deepEqual(planShip({ hash: 'h1', hasNativeTag: false, critical: true, updates: [] }), { path: 'build' });
});

test('planShip: known fingerprint ships OTA at 20, critical at 100', () => {
  assert.deepEqual(planShip({ hash: 'h1', hasNativeTag: true, critical: false, updates: [u(null)] }), { path: 'ota', rollout: 20 });
  assert.deepEqual(planShip({ hash: 'h1', hasNativeTag: true, critical: true, updates: [] }), { path: 'ota', rollout: 100 });
});

test('planShip: partial rollout on this runtime blocks; other runtimes do not', () => {
  assert.equal(planShip({ hash: 'h1', hasNativeTag: true, critical: false, updates: [u(20)] }).path, 'blocked');
  assert.equal(planShip({ hash: 'h1', hasNativeTag: true, critical: false, updates: [u(20, 'h0')] }).path, 'ota');
});

test('isNewestRelease: only the highest v* tag may ship (semver order, not text order)', () => {
  const tags = ['v1.0.1', 'v1.2.0', 'v1.10.0', 'v1.9.3', 'native/abc', '1.0.0'];
  assert.equal(isNewestRelease('v1.10.0', tags), true);
  assert.equal(isNewestRelease('v1.9.3', tags), false);
  assert.equal(isNewestRelease('v1.2.0', tags), false);
  assert.equal(isNewestRelease('v2.0.0', tags), false);
});
