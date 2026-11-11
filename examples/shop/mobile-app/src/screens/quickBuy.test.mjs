import assert from 'node:assert/strict';
import test from 'node:test';
import { next } from './quickBuy.mjs';

test('quick buy happy path', () => {
  const path = ['TAP_BUY', 'ORDER_OK', 'STATUS_SHIPPED'];
  assert.equal(path.reduce(next, 'idle'), 'done');
});
