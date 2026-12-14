import test from 'node:test';
import assert from 'node:assert/strict';
import {sheetTop} from '../stationLayout.js';

test('the sheet starts a handle-width above the first control', () => {
  const items = [{top: 20, order: -6}, {top: 90, order: -5}, {top: 130, order: -2}, {top: 420, order: 0}, {top: 520, order: 0}];
  assert.equal(sheetTop(items, 36), 384);
});

test('header and visual items (negative order) never move the sheet', () => {
  assert.equal(sheetTop([{top: 10, order: -2}, {top: 200, order: 0}], 24), 176);
});

test('a station with no controls has no sheet, and the sheet never starts above the screen', () => {
  assert.equal(sheetTop([{top: 10, order: -2}]), 0);
  assert.equal(sheetTop([{top: 10, order: 0}], 36), 0);
});
