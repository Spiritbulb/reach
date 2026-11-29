import assert from 'node:assert/strict';
import { test } from 'node:test';
import { maskKenyanPhone } from './phone.ts';

test('maskKenyanPhone keeps the prefix and last three digits', () => {
  assert.equal(maskKenyanPhone('0712345678'), '07••• ••678');
  assert.equal(maskKenyanPhone('254712345678'), '07••• ••678');
  assert.equal(maskKenyanPhone('+254 112 345 678'), '01••• ••678');
});

test('maskKenyanPhone leaves very short input alone', () => {
  assert.equal(maskKenyanPhone('123'), '123');
});
