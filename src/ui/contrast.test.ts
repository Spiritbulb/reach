import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastRatio } from './contrast.ts';
import { dark, light } from './palettes.ts';

// Composite an rgba(r,g,b,a) soft fill over an opaque #rrggbb surface, giving the real background.
function over(rgba: string, surface: string): string {
  const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(rgba);
  if (!m) throw new Error(`expected rgba(), got ${rgba}`);
  const a = Number(m[4]);
  const s = parseInt(surface.slice(1), 16);
  const ch = [s >> 16, (s >> 8) & 255, s & 255].map((b, i) => Math.round(Number(m[i + 1]) * a + b * (1 - a)));
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
}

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

// Pill/Banner text is `caption` (12 px), so it needs 4.5:1 against its real (composited) fill.
// The darkest realistic surface in light mode is `bg`; `surface` (white) is lighter, so bg is the floor.
for (const tone of ['tint', 'success', 'warning', 'danger'] as const) {
  test(`light ${tone} Pill text reads on its soft fill`, () => {
    for (const surface of [light.surface, light.bg]) {
      const fill = over(light[`${tone}Soft` as const], surface);
      const fg = tone === 'tint' ? light.tintOnSoft : light[tone]; // tint text on its own soft fill is too weak; Pill uses tintOnSoft
      assert.ok(contrastRatio(fg, fill) >= 4.5, `${tone} on ${fill}`);
    }
  });
}

test('light secondary text reads on raised surfaces and soft fills', () => {
  assert.ok(contrastRatio(light.secondary, light.surfaceRaised) >= 4.5);
  for (const tone of ['tint', 'success', 'warning', 'danger'] as const) {
    assert.ok(contrastRatio(light.secondary, over(light[`${tone}Soft` as const], light.bg)) >= 4.5, tone);
  }
});

test('onTint reads on the accent fill in both palettes', () => {
  assert.ok(contrastRatio(dark.onTint, dark.tintFill) >= 4.5);
  assert.ok(contrastRatio(light.onTint, light.tintFill) >= 4.5);
});

test('light tint reads as text on white and bg', () => {
  assert.ok(contrastRatio(light.tint, light.bg) >= 4.5);
});
