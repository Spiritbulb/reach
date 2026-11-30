import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fingerprintHash } from './fingerprint.ts';

// Slow: shells out to Expo's fingerprint tool twice.
test('version and critical flag do not change the fingerprint', () => {
  const a = fingerprintHash({ REACH_APP_VERSION: '1.0.1', REACH_CRITICAL_UPDATE: '' });
  const b = fingerprintHash({ REACH_APP_VERSION: '7.3.0', REACH_CRITICAL_UPDATE: '1' });
  assert.match(a, /^[0-9a-f]{40}$/);
  assert.equal(a, b);
});
