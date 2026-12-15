import test from 'node:test';
import assert from 'node:assert/strict';
import {DAILY_GOALS, DEFAULT_GOAL, crossedGoal, goalProgress, normalizeGoal, shouldNotify, streakBannerText, streakWarningDue, withReachedDay} from '../goalMath.js';
import {MAX_HEARTS, REFILL_MS, fullHearts, gainHeart, loseHeart, nextRefillAt, refill} from '../heartsMath.js';
import {REVIEW_SIZE, pickReview, reviewDoneRef, reviewPool, reviewStatus} from '../reviewModel.js';
import {badgeCatalog, earnedBadgeIds, isPerfectSession, newBadges} from '../badgeRules.js';
import {createBadgeState, createGoalState, createHeartsState, createRemindersState} from '../localState.js';
import {summarize} from '../xpMath.js';

const memory = () => { const map = new Map(); return {getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map}; };
const at = (iso) => new Date(iso);
const award = day => ({kind: 'lesson_complete', ref: day, xp: 20, day});

test('goal progress is clamped and defaults to 20', () => {
  assert.deepEqual(DAILY_GOALS, [20, 40, 60]);
  assert.equal(normalizeGoal(undefined), DEFAULT_GOAL);
  assert.equal(normalizeGoal('40'), 40);
  assert.equal(normalizeGoal(35), DEFAULT_GOAL);
  assert.deepEqual(goalProgress(10, 20), {goal: 20, xp: 10, pct: 50, reached: false, remaining: 10});
  assert.equal(goalProgress(95, 60).pct, 100);
  assert.equal(goalProgress(60, 60).reached, true);
  assert.equal(goalProgress(-4, 20).xp, 0);
  assert.equal(goalProgress(NaN, 20).pct, 0);
});

test('crossing the goal is detected once, at the moment it is reached', () => {
  assert.equal(crossedGoal(15, 25, 20), true);
  assert.equal(crossedGoal(20, 30, 20), false);
  assert.equal(crossedGoal(0, 19, 20), false);
  assert.equal(crossedGoal(10, 20, 20), true);
});

test('days the goal was reached are kept sorted and unique', () => {
  assert.deepEqual(withReachedDay([], '2026-12-14', 20, 20), ['2026-12-14']);
  assert.deepEqual(withReachedDay(['2026-12-14', 'junk'], '2026-12-14', 40, 20), ['2026-12-14']);
  assert.deepEqual(withReachedDay(['2026-12-15'], '2026-12-14', 5, 20), ['2026-12-15']);
  assert.deepEqual(withReachedDay(['2026-12-15'], '2026-12-14', 20, 20), ['2026-12-14', '2026-12-15']);
  assert.deepEqual(withReachedDay(null, '2026-12-14', 0, 20), []);
});

test('streak at risk: last active day was yesterday, nothing today, after 6pm', () => {
  const awards = [award('2026-12-12'), award('2026-12-13')];
  const evening = at('2026-12-14T18:30:00'), afternoon = at('2026-12-14T17:59:00');
  assert.equal(streakWarningDue(summarize(awards, evening), evening), true);
  assert.equal(streakWarningDue(summarize(awards, afternoon), afternoon), false);
  const done = summarize([...awards, award('2026-12-14')], evening);
  assert.equal(streakWarningDue(done, evening), false);
  const lapsed = summarize([award('2026-12-10')], evening);
  assert.equal(streakWarningDue(lapsed, evening), false); // an old streak is already over
  assert.equal(streakWarningDue(summarize([], evening), evening), false);
  assert.match(streakBannerText(2), /Keep your 2-day streak: one station or a quick review/);
});

test('a reminder needs opt-in, permission, a streak at risk in the evening, and fires once a day', () => {
  const now = at('2026-12-14T19:00:00'), summary = summarize([award('2026-12-13')], now);
  const base = {enabled: true, permission: 'granted', summary, now, lastDay: null};
  assert.equal(shouldNotify(base), true);
  assert.equal(shouldNotify({...base, enabled: false}), false);
  assert.equal(shouldNotify({...base, permission: 'denied'}), false);
  assert.equal(shouldNotify({...base, permission: 'default'}), false);
  assert.equal(shouldNotify({...base, lastDay: '2026-12-14'}), false);
  assert.equal(shouldNotify({...base, lastDay: '2026-12-13'}), true);
  assert.equal(shouldNotify({...base, now: at('2026-12-14T10:00:00')}), false);
});

test('hearts: a wrong answer costs one, one comes back every 30 minutes, never past five', () => {
  const t0 = Date.UTC(2026, 11, 14, 12);
  let s = fullHearts(t0);
  s = loseHeart(s, t0);
  assert.deepEqual(s, {count: 4, since: t0});
  s = loseHeart(s, t0 + 1000);
  assert.equal(s.count, 3);
  assert.equal(refill(s, t0 + REFILL_MS - 1).count, 3);
  assert.equal(refill(s, t0 + REFILL_MS).count, 4);
  assert.equal(refill(s, t0 + 2 * REFILL_MS).count, 5);
  assert.equal(refill(s, t0 + 10 * REFILL_MS).count, 5);
  assert.equal(nextRefillAt(s, t0 + 5000), t0 + REFILL_MS);
  assert.equal(nextRefillAt(fullHearts(t0), t0), null);
});

test('hearts: refill keeps the partial wait, and the timer starts when a full set first drops', () => {
  const t0 = 1_000_000_000_000;
  const s = {count: 2, since: t0};
  const later = refill(s, t0 + REFILL_MS * 1.5);
  assert.deepEqual(later, {count: 3, since: t0 + REFILL_MS});
  assert.equal(nextRefillAt(later, t0 + REFILL_MS * 1.5), t0 + 2 * REFILL_MS);
  const drop = loseHeart(fullHearts(t0), t0 + 7 * REFILL_MS);
  assert.deepEqual(drop, {count: 4, since: t0 + 7 * REFILL_MS});
});

test('hearts: at zero a wrong answer cannot go negative, and a review answer gives one back', () => {
  const t0 = 5_000_000_000_000;
  let s = {count: 1, since: t0};
  s = loseHeart(s, t0);
  assert.equal(s.count, 0);
  assert.equal(loseHeart(s, t0).count, 0);
  s = gainHeart(s, t0 + 1000);
  assert.equal(s.count, 1);
  assert.equal(gainHeart({count: 4, since: t0}, t0).count, MAX_HEARTS);
  assert.equal(gainHeart(fullHearts(t0), t0).count, MAX_HEARTS);
});

test('hearts: damaged state and a clock that went backwards stay safe', () => {
  const t0 = 2_000_000_000_000;
  assert.equal(refill({count: 99, since: 'x'}, t0).count, MAX_HEARTS);
  assert.equal(refill(null, t0).count, MAX_HEARTS);
  assert.equal(refill({count: -3, since: t0}, t0).count, 0);
  const back = refill({count: 2, since: t0 + 10 * REFILL_MS}, t0);
  assert.deepEqual(back, {count: 2, since: t0});
  assert.equal(nextRefillAt({count: 2, since: t0 + 10 * REFILL_MS}, t0), t0 + REFILL_MS);
});

test('the hearts store persists, refills while closed, and obeys the on/off switch', () => {
  const storage = memory();
  let now = 1_800_000_000_000;
  const make = () => createHeartsState({storage: () => storage, now: () => now});
  const hearts = make();
  assert.equal(hearts.get().count, 5);
  hearts.lose(); hearts.lose();
  assert.equal(hearts.get().count, 3);
  now += REFILL_MS * 2 + 5;
  assert.equal(make().get().count, 5); // reopened later: refilled
  now = 1_800_000_000_000;
  const reopened = make();
  assert.equal(reopened.get().count, 3);
  for (let i = 0; i < 5; i++) reopened.lose();
  assert.equal(reopened.get().blocked, true);
  assert.equal(reopened.get().nextAt, now + REFILL_MS);
  reopened.gain();
  assert.equal(reopened.get().count, 1);
  assert.equal(reopened.get().blocked, false);
  reopened.setEnabled(false);
  assert.equal(reopened.get().blocked, false);
  reopened.lose();
  assert.equal(reopened.get().count, 1); // off: nothing is spent
  assert.equal(make().get().enabled, false);
});

const lesson = (id, extra = {}) => ({
  id, terms: ['alpha', 'beta', 'gamma'], concept: 'Alpha is first. Beta comes second. Gamma is last.', objectives: [],
  variants: [{label: 'v', blocks: ['a', 'b', 'c'], explanation: 'e', outcome: 'o'}],
  exercise: {question: `${id} exercise?`, options: ['x', 'y'], correct: 1, explanation: 'because'},
  check: {question: `${id} check?`, options: ['x', 'y'], correct: 0, explanation: 'because'}, ...extra,
});

test('review pool: exercise, checks and fill-the-blank items of the finished lessons', () => {
  const pool = reviewPool([lesson('one', {check2: {question: 'second?', options: ['p', 'q'], correct: 1, explanation: 'b'}}), null]);
  const ids = pool.map(item => item.id);
  assert.ok(ids.includes('one:exercise') && ids.includes('one:check') && ids.includes('one:check2'));
  assert.ok(ids.some(id => id.startsWith('one:terms:')));
  for (const item of pool) assert.ok(item.options.length >= 2 && item.options[item.correct] !== undefined);
  assert.deepEqual(reviewPool([]), []);
  assert.deepEqual(reviewPool(undefined), []);
});

test('review selection is deterministic per day, differs between days, and tops out at five', () => {
  const pool = reviewPool(['a', 'b', 'c', 'd'].map(id => lesson(id)));
  assert.ok(pool.length > REVIEW_SIZE);
  const mon = pickReview(pool, '2026-12-14'), again = pickReview([...pool].reverse(), '2026-12-14'), tue = pickReview(pool, '2026-12-15');
  assert.equal(mon.length, REVIEW_SIZE);
  assert.deepEqual(mon.map(i => i.id), again.map(i => i.id)); // not tied to the order lessons were finished in
  assert.notDeepEqual(mon.map(i => i.id), tue.map(i => i.id));
  assert.equal(new Set(mon.map(i => i.id)).size, REVIEW_SIZE);
  assert.deepEqual(mon.map(i => i.ref), [1, 2, 3, 4, 5].map(n => `review:2026-12-14:${n}`));
  assert.equal(reviewDoneRef('2026-12-14'), 'review:2026-12-14:done');
});

test('review with few or no lessons uses what exists', () => {
  const small = reviewPool([{id: 'tiny', terms: [], concept: 'x', exercise: {question: 'q', options: ['a', 'b'], correct: 0, explanation: ''}}]);
  assert.equal(pickReview(small, '2026-12-14').length, 1);
  assert.equal(pickReview([], '2026-12-14').length, 0);
  assert.equal(reviewStatus({available: 0, doneDay: null, today: '2026-12-14'}), 'locked');
  assert.equal(reviewStatus({available: 3, doneDay: null, today: '2026-12-14'}), 'ready');
  assert.equal(reviewStatus({available: 3, doneDay: '2026-12-14', today: '2026-12-14'}), 'done');
  assert.equal(reviewStatus({available: 3, doneDay: '2026-12-13', today: '2026-12-14'}), 'ready');
});

const catalog = badgeCatalog([{id: 'm1', title: 'One'}, {id: 'm2', title: 'Two'}]);
test('badges: stations, modules, streaks, perfect, lab and goal days', () => {
  assert.equal(new Set(catalog.map(b => b.id)).size, catalog.length);
  assert.deepEqual([...earnedBadgeIds({})], []);
  assert.deepEqual([...earnedBadgeIds({stationsDone: 1})], ['first-station']);
  assert.ok(earnedBadgeIds({stationsDone: 5}).has('five-stations'));
  assert.ok(!earnedBadgeIds({stationsDone: 4}).has('five-stations'));
  assert.deepEqual([...earnedBadgeIds({modulesDone: ['m2']})], ['module:m2']);
  const streak = earnedBadgeIds({longestStreak: 7});
  assert.ok(streak.has('streak-3') && streak.has('streak-7') && !streak.has('streak-30'));
  assert.ok(earnedBadgeIds({longestStreak: 30}).has('streak-30'));
  assert.ok(earnedBadgeIds({perfectStations: 1}).has('perfect-station'));
  assert.ok(earnedBadgeIds({labsDone: 1}).has('lab-finished'));
  assert.ok(!earnedBadgeIds({goalDays: 6}).has('goal-7') && earnedBadgeIds({goalDays: 7}).has('goal-7'));
});

test('badges: only the ones not stored yet are new, with today as the date', () => {
  const fresh = newBadges(catalog, {stationsDone: 5, longestStreak: 3}, {'first-station': '2026-12-01'}, '2026-12-14');
  assert.deepEqual(fresh, {'five-stations': '2026-12-14', 'streak-3': '2026-12-14'});
  assert.deepEqual(newBadges(catalog, {stationsDone: 5}, {'first-station': 'x', 'five-stations': 'y'}, '2026-12-14'), {});
  assert.deepEqual(newBadges(catalog, {}, {'first-station': '2026-12-01'}, '2026-12-14'), {}); // nothing is taken away
});

test('a perfect session has no wrong answer anywhere and every practice item right first time', () => {
  const ok = {answered: 3, wrong: 0, misses: 0, practice: {a: {first: true}, b: {first: true}}};
  assert.equal(isPerfectSession(ok), true);
  assert.equal(isPerfectSession({...ok, misses: 1}), false);
  assert.equal(isPerfectSession({...ok, practice: {a: {first: true}, b: {first: false}}}), false);
  assert.equal(isPerfectSession({...ok, answered: 0}), false);
  assert.equal(isPerfectSession(null), false);
});

test('goal, badge and reminder state survive a reload and repair bad data', () => {
  const storage = memory();
  const goal = createGoalState({storage: () => storage});
  assert.equal(goal.get().goal, 20);
  goal.set({goal: 40});
  assert.equal(createGoalState({storage: () => storage}).get().goal, 40);
  storage.setItem('siaset-goal-v1', '{"goal":7,"reached":"nope"}');
  assert.deepEqual(createGoalState({storage: () => storage}).get(), {goal: 20, reached: []});
  const badges = createBadgeState({storage: () => storage});
  badges.set(s => ({...s, earned: {...s.earned, 'first-station': '2026-12-14'}, unseen: ['first-station']}));
  assert.deepEqual(createBadgeState({storage: () => storage}).get().earned, {'first-station': '2026-12-14'});
  storage.setItem('siaset-badges-v1', '{"earned":{"x":5,"y":"2026-01-01"}}');
  assert.deepEqual(createBadgeState({storage: () => storage}).get().earned, {y: '2026-01-01'});
  storage.setItem('siaset-reminders-v1', 'not json');
  assert.deepEqual(createRemindersState({storage: () => storage}).get(), {on: false, lastDay: null});
  assert.doesNotThrow(() => createGoalState({storage: () => { throw new Error('blocked'); }}).set({goal: 60}));
});

import {leaderboardRows} from '../classModel.js';
test('leaderboard shows the top ten plus the learner\'s own row when they are further down', () => {
  const rows = Array.from({length: 14}, (_, i) => ({display_name: `P${i + 1}`, xp: 100 - i, is_me: i === 11}));
  const {shown, me, gap} = leaderboardRows(rows);
  assert.equal(shown.length, 10);
  assert.deepEqual([me.rank, me.display_name, gap], [12, 'P12', true]);
  const near = leaderboardRows(rows.map((r, i) => ({...r, is_me: i === 10})));
  assert.deepEqual([near.me.rank, near.gap], [11, false]);
  const inside = leaderboardRows(rows.map((r, i) => ({...r, is_me: i === 2})));
  assert.equal(inside.me, null);
  assert.deepEqual(leaderboardRows(null), {shown: [], me: null, gap: false});
});
