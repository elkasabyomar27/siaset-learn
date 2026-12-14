import test from 'node:test';
import assert from 'node:assert/strict';
import {createSheetStack} from '../sheetStack.js';

function make() {
  const log = [], stack = createSheetStack({lock: () => log.push('lock'), unlock: () => log.push('unlock')});
  return {log, stack};
}

test('only the topmost sheet is on top', () => {
  const {stack} = make(), a = {}, b = {};
  stack.push(a); stack.push(b);
  assert.equal(stack.isTop(a), false);
  assert.equal(stack.isTop(b), true);
  stack.remove(b);
  assert.equal(stack.isTop(a), true);
});

test('the scroll lock is taken once and released when the last sheet closes', () => {
  const {stack, log} = make(), a = {}, b = {};
  stack.push(a); stack.push(b);
  assert.deepEqual(log, ['lock']);
  stack.remove(b);
  assert.deepEqual(log, ['lock']);
  stack.remove(a);
  assert.deepEqual(log, ['lock', 'unlock']);
});

test('closing a lower sheet first keeps the lock for the one above', () => {
  const {stack, log} = make(), a = {}, b = {};
  stack.push(a); stack.push(b);
  stack.remove(a);
  assert.deepEqual(log, ['lock']);
  assert.equal(stack.isTop(b), true);
  stack.remove(b);
  assert.deepEqual(log, ['lock', 'unlock']);
});

test('removing an unknown or already-removed sheet does nothing', () => {
  const {stack, log} = make(), a = {};
  stack.remove(a);
  stack.push(a); stack.remove(a); stack.remove(a);
  assert.deepEqual(log, ['lock', 'unlock']);
  assert.equal(stack.size, 0);
  assert.equal(stack.isTop(a), false);
});
