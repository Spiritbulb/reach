import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freshness, maxAgeFor } from './cache-policy.ts';

const MIN = 60_000;
const now = 1_000_000_000_000;

test('freshness: younger than its max age is used without a request', () => {
  assert.equal(freshness(now - MIN, '/reach/products', now, 0), 'fresh');
});

test('freshness: aged past its max age is shown and refreshed in the background', () => {
  assert.equal(freshness(now - 5 * MIN, '/reach/products', now, 0), 'refresh');
  assert.equal(freshness(now - MIN, '/reach/vendor/orders', now, 0), 'refresh');
});

test('freshness: older than a day waits for the network', () => {
  assert.equal(freshness(now - 25 * 60 * MIN, '/reach/products', now, 0), 'wait');
});

test('freshness: marked stale waits for the network, however young', () => {
  const savedAt = now - 1000;
  assert.equal(freshness(savedAt, '/reach/products', now, savedAt), 'wait');
  assert.equal(freshness(savedAt, '/reach/products', now, now - 500), 'wait');
  assert.equal(freshness(savedAt, '/reach/products', now, savedAt - 1), 'fresh');
});

test('maxAgeFor: orders are short-lived, areas long-lived', () => {
  assert.equal(maxAgeFor('/reach/shop/orders'), 30_000);
  assert.equal(maxAgeFor('/reach/shop/orders/ABC-1'), 30_000);
  assert.ok(maxAgeFor('/reach/areas') > 60 * MIN);
});
