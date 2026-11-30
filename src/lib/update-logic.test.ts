import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCriticalManifest, updatePrompt } from './update-logic.ts';

test('updatePrompt: nothing pending shows nothing', () => {
  assert.equal(updatePrompt({ pending: false, critical: true }), 'none');
});

test('updatePrompt: routine pending update is the quiet row', () => {
  assert.equal(updatePrompt({ pending: true, critical: false }), 'row');
});

test('updatePrompt: critical pending update is the modal', () => {
  assert.equal(updatePrompt({ pending: true, critical: true }), 'modal');
});

test('isCriticalManifest reads extra.expoClient.extra.criticalUpdate', () => {
  assert.equal(isCriticalManifest({ extra: { expoClient: { extra: { criticalUpdate: true } } } }), true);
  assert.equal(isCriticalManifest({ extra: { expoClient: { extra: { criticalUpdate: false } } } }), false);
  assert.equal(isCriticalManifest({ extra: { expoClient: { extra: { criticalUpdate: 'true' } } } }), false);
  assert.equal(isCriticalManifest(undefined), false);
  assert.equal(isCriticalManifest({}), false);
});
