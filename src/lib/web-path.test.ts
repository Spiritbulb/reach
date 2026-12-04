import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webPathFromUrl } from './web-path.ts';

test('a storefront settings URL becomes its path', () => {
  assert.equal(
    webPathFromUrl('https://app.mcloud.co.ke/org/acme/shop/settings/orders'),
    '/org/acme/shop/settings/orders',
  );
});

test('the query is kept', () => {
  assert.equal(webPathFromUrl('https://mcloud.co.ke/org?tab=stores'), '/org?tab=stores');
});

test('other sites and bad URLs are refused', () => {
  assert.equal(webPathFromUrl('https://evil.example/org'), null);
  assert.equal(webPathFromUrl('https://mcloud.co.ke.evil.example/org'), null);
  assert.equal(webPathFromUrl('http://mcloud.co.ke/org'), null);
  assert.equal(webPathFromUrl('not a url'), null);
});
