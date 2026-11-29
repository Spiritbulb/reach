import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupAreas } from './area-groups.ts';

const n = { id: 'n', name: 'Nairobi', parent_id: null };
const k = { id: 'k', name: 'Kilimani', parent_id: 'n' };
const l = { id: 'l', name: 'Lavington', parent_id: 'n' };
const m = { id: 'm', name: 'Nakuru', parent_id: null };
const all = [n, k, l, m];

test('no query lists every town with its children', () => {
  assert.deepEqual(groupAreas(all, ''), [{ town: n, children: [k, l] }, { town: m, children: [] }]);
});

test('a child match keeps its town and only the matching children', () => {
  assert.deepEqual(groupAreas(all, 'kili'), [{ town: n, children: [k] }]);
});

test('a town match without children', () => {
  assert.deepEqual(groupAreas(all, 'naku'), [{ town: m, children: [] }]);
});

test('a town name match keeps all its children', () => {
  assert.deepEqual(groupAreas(all, ' NAIROBI '), [{ town: n, children: [k, l] }]);
});

test('exclude removes the id wherever it appears', () => {
  assert.deepEqual(groupAreas(all, '', 'k'), [{ town: n, children: [l] }, { town: m, children: [] }]);
});

test('an excluded town still shows its children', () => {
  assert.deepEqual(groupAreas(all, '', 'n'), [{ town: n, children: [k, l] }, { town: m, children: [] }]);
});
