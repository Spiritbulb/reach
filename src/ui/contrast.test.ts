import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastRatio } from './contrast.ts';
import { dark, light } from './palettes.ts';

test('contrastRatio matches the WCAG extremes', () => {
  assert.ok(Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 0.01);
  assert.ok(Math.abs(contrastRatio('#ffffff', '#ffffff') - 1) < 0.01);
});

test('light palette text is readable', () => {
  assert.ok(contrastRatio(light.tint, light.surface) >= 4.5);
  assert.ok(contrastRatio(light.secondary, light.bg) >= 4.5);
  assert.ok(contrastRatio(light.label, light.surface) >= 7);
});

test('dark palette secondary text is readable', () => {
  assert.ok(contrastRatio(dark.secondary, dark.bg) >= 4.5);
});

test('light and dark palettes have the same keys', () => {
  assert.deepEqual(Object.keys(light).sort(), Object.keys(dark).sort());
});
