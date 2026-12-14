import test from 'node:test';
import assert from 'node:assert/strict';
import {assignmentPill, formatPin, percent, isLate} from '../classModel.js';

test('assignment pill: a grade beats a hand-in beats station progress', () => {
  assert.equal(assignmentPill({submission: {graded_at: 'x'}, overdue: true, stationsTotal: 2, stationsDone: 0}).label, 'Graded');
  assert.equal(assignmentPill({submission: {}, overdue: true, stationsTotal: 2, stationsDone: 0}).label, 'Handed in');
  assert.equal(assignmentPill({overdue: true, stationsTotal: 2, stationsDone: 2}).label, 'Stations done');
  assert.equal(assignmentPill({overdue: true, stationsTotal: 2, stationsDone: 1}).tone, 'late');
  assert.equal(assignmentPill({overdue: false, stationsTotal: 0, stationsDone: 0}).label, 'To do');
});

test('PIN is grouped for reading and tolerates junk', () => {
  assert.equal(formatPin('482913'), '482 913');
  assert.equal(formatPin(482913), '482 913');
  assert.equal(formatPin(''), '');
  assert.equal(formatPin(null), '');
});

test('percent is whole and safe on zero', () => {
  assert.equal(percent(1, 3), 33);
  assert.equal(percent(2, 3), 67);
  assert.equal(percent(5, 0), 0);
});

test('late means after the due time, and never without one', () => {
  assert.equal(isLate('2026-01-02T00:00:00Z', '2026-01-01T00:00:00Z'), true);
  assert.equal(isLate('2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z'), false);
  assert.equal(isLate('2026-01-02T00:00:00Z', null), false);
});
