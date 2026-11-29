import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSellerTabRoute } from './tabBarHeight.ts';

test('seller tab routes have the tab bar', () => {
  for (const p of ['/deliver/orders', '/deliver/products', '/deliver/store', '/deliver/account', '/deliver/orders/']) {
    assert.equal(isSellerTabRoute(p), true, p);
  }
});

test('detail screens, buyer and other routes do not', () => {
  for (const p of ['/', '/deliver', '/deliver/products/42', '/deliver/delivery', '/buy', '/buy/account', '/admin']) {
    assert.equal(isSellerTabRoute(p), false, p);
  }
});
