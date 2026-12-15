import test from 'node:test';
import assert from 'node:assert/strict';
import {XP_KINDS, awardKey, dayNumber, localDay, mergeAwards, shiftDay, summarize, xpFor} from '../xpMath.js';

const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
const award = (day, xp = 10, kind = 'check_correct', ref = day + xp) => ({kind, ref, xp, day});

test('xp amounts', () => {
  assert.deepEqual(XP_KINDS, {lesson_complete: 20, check_first_try: 10, check_correct: 5, lab_complete: 15, practice_correct: 2});
  assert.equal(xpFor('lesson_complete'), 20);
  assert.equal(xpFor('nonsense'), 0);
  assert.equal(awardKey('a', 'b:c'), 'a|b:c');
});

test('localDay follows the local clock at the day boundary', () => {
  assert.equal(localDay(at(2026, 12, 14, 23, 59)), '2026-12-14');
  assert.equal(localDay(at(2026, 12, 15, 0, 0)), '2026-12-15');
  assert.equal(localDay(at(2027, 1, 1, 0, 1)), '2027-01-01');
  assert.equal(localDay(at(2028, 2, 29, 23, 30)), '2028-02-29');
});

test('day arithmetic crosses months, years and leap days', () => {
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDay('2027-03-01', -1), '2027-02-28');
  assert.equal(shiftDay('2028-03-01', -1), '2028-02-29');
  assert.equal(dayNumber('2026-12-15') - dayNumber('2026-12-14'), 1);
  assert.equal(dayNumber('2026-03-29') - dayNumber('2026-03-28'), 1);
});

test('no awards means no streak and no xp', () => {
  assert.deepEqual(summarize([], at(2026, 12, 14)), {total: 0, today: 0, streak: 0, longest: 0, activeToday: false, atRisk: false, lastDay: null});
});

test('a streak ending today counts every consecutive day', () => {
  const awards = [award('2026-12-12'), award('2026-12-13'), award('2026-12-14', 5), award('2026-12-14', 20)];
  const s = summarize(awards, at(2026, 12, 14));
  assert.equal(s.streak, 3);
  assert.equal(s.longest, 3);
  assert.equal(s.activeToday, true);
  assert.equal(s.atRisk, false);
  assert.equal(s.today, 25);
  assert.equal(s.total, 45);
});

test('a streak ending yesterday is at risk until something is earned today', () => {
  const awards = [award('2026-12-12'), award('2026-12-13')];
  const s = summarize(awards, at(2026, 12, 14, 0, 5));
  assert.equal(s.streak, 2);
  assert.equal(s.atRisk, true);
  assert.equal(s.today, 0);
  const later = summarize([...awards, award('2026-12-14', 5)], at(2026, 12, 14, 23, 59));
  assert.equal(later.streak, 3);
  assert.equal(later.atRisk, false);
});

test('the streak resets after a missed day but the longest run is kept', () => {
  const awards = [award('2026-12-01'), award('2026-12-02'), award('2026-12-03'), award('2026-12-04'), award('2026-12-10')];
  const s = summarize(awards, at(2026, 12, 12));
  assert.equal(s.streak, 0);
  assert.equal(s.longest, 4);
  assert.equal(s.lastDay, '2026-12-10');
  assert.equal(s.atRisk, false);
});

test('the same award moment is a new local day once midnight passes', () => {
  const awards = [award('2026-12-14')];
  assert.equal(summarize(awards, at(2026, 12, 14, 23, 59)).atRisk, false);
  assert.equal(summarize(awards, at(2026, 12, 15, 0, 0)).atRisk, true);
  assert.equal(summarize(awards, at(2026, 12, 16, 0, 0)).streak, 0);
});

test('streaks run across a month and year boundary', () => {
  const awards = [award('2026-12-30'), award('2026-12-31'), award('2027-01-01')];
  assert.equal(summarize(awards, at(2027, 1, 1)).streak, 3);
});

test('a day dated slightly ahead (time-zone slack) does not break the current streak', () => {
  const awards = [award('2026-12-13'), award('2026-12-14'), award('2026-12-15')];
  const s = summarize(awards, at(2026, 12, 14));
  assert.equal(s.streak, 2);
  assert.equal(s.longest, 3);
});

test('malformed awards are ignored', () => {
  const s = summarize([null, {kind: 'x', ref: 'y', xp: 5, day: 'soon'}, {kind: 'x', ref: 'z', xp: NaN, day: '2026-12-14'}, award('2026-12-14', 5)], at(2026, 12, 14));
  assert.equal(s.total, 5);
  assert.equal(s.streak, 1);
});

test('mergeAwards keeps one award per kind and ref, preferring the first list', () => {
  const remote = [{kind: 'lesson_complete', ref: 'a', xp: 20, day: '2026-12-10'}];
  const local = [{kind: 'lesson_complete', ref: 'a', xp: 20, day: '2026-12-14'}, {kind: 'lab_complete', ref: 'tn5', xp: 15, day: '2026-12-14'}];
  const merged = mergeAwards(remote, local);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(a => a.ref === 'a').day, '2026-12-10');
});
