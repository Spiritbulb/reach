import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAuthCallback, redeemErrorMessage, toBase64Url } from './pkce.ts';

test('toBase64Url swaps the URL-unsafe characters and drops padding', () => {
  assert.equal(toBase64Url('ab+/cd=='), 'ab-_cd');
});

test('parseAuthCallback reads a ticket', () => {
  assert.deepEqual(parseAuthCallback('reach://auth-callback?ticket=t1'), { ticket: 't1' });
});

test('parseAuthCallback reads an error', () => {
  assert.deepEqual(parseAuthCallback('reach://auth-callback?error=handoff_failed'), { error: 'handoff_failed' });
});

test('parseAuthCallback returns null with neither ticket nor error', () => {
  assert.equal(parseAuthCallback('reach://auth-callback'), null);
});

test('parseAuthCallback ignores other origins', () => {
  assert.equal(parseAuthCallback('https://evil.example/?ticket=t1'), null);
});

test('redeemErrorMessage: a busy or broken server is not an expired link', () => {
  for (const s of [429, 500, 502, 503]) assert.equal(redeemErrorMessage(s), "Couldn't finish signing in. Try again.");
});

test('redeemErrorMessage: 400 means the link expired or was used', () => {
  assert.equal(redeemErrorMessage(400), 'That link has expired. Please try again.');
});
