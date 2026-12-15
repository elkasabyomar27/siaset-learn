import test from 'node:test';
import assert from 'node:assert/strict';
import {createXpStore, XP_STORAGE_KEY} from '../xp.js';

const clock = (iso = '2026-12-14T12:00:00') => { let t = new Date(iso); return {now: () => new Date(t), set: v => { t = new Date(v); }}; };
function memory() { const map = new Map(); return {getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map}; }
function fakeClient({failWith = null, rejectKinds = [], respond = null, pull = null} = {}) {
  const calls = [], pulls = [];
  const builder = (run, signal = {}) => ({abortSignal: value => builder(run, {value}), then: (ok, bad) => run(signal.value).then(ok, bad)});
  return {calls, pulls, from: table => ({
    upsert: (rows, options) => builder(async signal => {
      calls.push({table, rows, options, signal});
      if (respond) return respond(rows, calls.length);
      if (failWith) return {error: failWith};
      if (rows.some(r => rejectKinds.includes(r.ref))) return {error: {code: '23514', message: 'xp_awards: day out of range'}};
      return {error: null};
    }),
    select: () => { const chain = {order: () => chain, range: (from, to) => builder(async () => {
      pulls.push([from, to]);
      if (pull) return pull(from, to, pulls.length);
      return {data: failWith ? null : [{kind: 'lesson_complete', ref: 'remote', xp: 20, day: '2026-12-13'}], error: failWith};
    })}; return chain; },
  })};
}
const make = (extra = {}) => { const store = memory(), c = clock(); return {store, c, xp: createXpStore({storage: () => store, now: c.now, events: null, ...extra})}; };

test('an award counts once, even if earned again', () => {
  const {xp} = make();
  assert.equal(xp.award('lesson_complete', 'anatomy'), 20);
  assert.equal(xp.award('lesson_complete', 'anatomy'), 0);
  assert.equal(xp.award('check_first_try', 'anatomy:check'), 10);
  const s = xp.getSnapshot();
  assert.equal(s.total, 30);
  assert.equal(s.streak, 1);
  assert.equal(s.today, 30);
});

test('invalid awards are ignored', () => {
  const {xp} = make();
  assert.equal(xp.award('free_xp', 'x'), 0);
  assert.equal(xp.award('lesson_complete', ''), 0);
  assert.equal(xp.award('lesson_complete', 'x'.repeat(201)), 0);
  assert.equal(xp.getSnapshot().total, 0);
});

test('awards survive a reload', () => {
  const {xp, store} = make();
  xp.award('lab_complete', 'tn5');
  const again = createXpStore({storage: () => store, now: () => new Date('2026-12-14T18:00:00'), events: null});
  assert.equal(again.getSnapshot().total, 15);
  assert.ok(store.map.get(XP_STORAGE_KEY));
});

test('signing in uploads what was earned signed-out, with ignore-duplicates', async () => {
  const {xp} = make(), client = fakeClient();
  xp.award('lesson_complete', 'anatomy');
  await xp.attach(client, {id: 'user-1'});
  const call = client.calls.find(c => c.rows);
  assert.equal(call.table, 'xp_awards');
  assert.deepEqual(call.options, {onConflict: 'user_id,kind,ref', ignoreDuplicates: true});
  assert.deepEqual(call.rows, [{user_id: 'user-1', kind: 'lesson_complete', ref: 'anatomy', xp: 20, day: '2026-12-14'}]);
  const s = xp.getSnapshot();
  assert.equal(s.pending, 0);
  assert.equal(s.total, 40); // 20 local + 20 pulled from the server
  assert.equal(s.streak, 2);
});

test('anonymous sessions never upload', async () => {
  const {xp} = make(), client = fakeClient();
  await xp.attach(client, {id: 'anon', is_anonymous: true});
  xp.award('lesson_complete', 'a');
  await xp.flush();
  assert.equal(client.calls.length, 0);
  assert.equal(xp.getSnapshot().total, 20);
});

test('a missing table or offline keeps the queue and never throws', async () => {
  const {xp, c} = make(), client = fakeClient({failWith: {code: 'PGRST205', message: 'table not found'}});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'a');
  await xp.flush();
  assert.equal(xp.getSnapshot().pending, 1);
  assert.equal(xp.getSnapshot().total, 20);
  const before = client.calls.length;
  await xp.flush(); // retried on demand
  assert.equal(client.calls.length, before + 1);
  c.set('2026-12-14T12:10:00');
});

test('rows the server refuses for good are kept as unsynced, others are sent', async () => {
  const {xp, store} = make(), client = fakeClient({rejectKinds: ['old']});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'old');
  xp.award('lesson_complete', 'fresh');
  await xp.flush();
  const s = xp.getSnapshot();
  assert.equal(s.pending, 0);
  assert.equal(s.unsynced, 1);
  assert.equal(s.total, 60); // both stay in local totals, plus the one remote award
  assert.deepEqual(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].unsynced, ['lesson_complete|old']);
  const calls = client.calls.length;
  await xp.flush();
  assert.equal(client.calls.length, calls); // refused rows are not retried
});

test('awards older than 30 days are never sent and are kept as unsynced', async () => {
  const {xp, c} = make(), client = fakeClient();
  xp.award('lesson_complete', 'ancient'); // dated 2026-12-14
  c.set('2027-02-01T12:00:00');
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'recent');
  await xp.flush();
  const sent = client.calls.flatMap(call => call.rows.map(r => r.ref));
  assert.deepEqual(sent, ['recent']);
  const s = xp.getSnapshot();
  assert.equal(s.pending, 0);
  assert.equal(s.unsynced, 1);
});

test('signing out uploads what is waiting, then clearUser clears that learner from this browser', async () => {
  const {xp, store} = make(), client = fakeClient();
  await xp.attach(client, {id: 'user-1'});
  client.calls.length = 0;
  xp.award('lesson_complete', 'last-minute');
  const r = await xp.prepareSignOut();
  assert.deepEqual(r, {unsent: 0, discarded: 0});
  assert.ok(client.calls.some(call => call.rows?.some(row => row.ref === 'last-minute')));
  xp.clearUser('user-1');
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'], undefined);
  assert.equal(xp.getSnapshot().signedIn, false);
  assert.equal(xp.getSnapshot().total, 0);
});

test('a hung upload is aborted, and a later flush sends a fresh request', async () => {
  const {xp, store} = make();
  let hang = true;
  const client = fakeClient({respond: () => (hang ? new Promise(() => {}) : {error: null})});
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms >= 10000 ? 30 : ms, ...rest); // shrink the 10s/20s caps for the test
  try {
    await xp.attach(client, {id: 'user-1'});
    xp.award('lesson_complete', 'stuck');
    await xp.flush();
    assert.equal(client.calls.length, 1);
    assert.equal(client.calls[0].signal.aborted, true);
    assert.equal(xp.getSnapshot().pending, 1);
    hang = false;
    await xp.flush();
    assert.equal(client.calls.length, 2);
    assert.equal(xp.getSnapshot().pending, 0);
    assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].pending.length, 0);
  } finally { globalThis.setTimeout = realSetTimeout; }
});

test('a missing table does not block sign-out: unsent is reported and the caller proceeds', async () => {
  const {xp, store} = make();
  await xp.attach(fakeClient({failWith: {code: 'PGRST205', message: 'table not found'}}), {id: 'user-1'});
  xp.award('lesson_complete', 'offline');
  const r = await xp.prepareSignOut();
  assert.deepEqual(r, {unsent: 1, discarded: 0});
  xp.clearUser('user-1');
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'], undefined);
});

test('401, 5xx and network errors keep the award pending', async () => {
  for (const failWith of [{code: 'PGRST301', message: 'JWT expired'}, {code: '', message: 'Failed to fetch'}, {code: '42501', message: 'denied'}, {code: '', status: 503, message: 'Service unavailable'}]) {
    const {xp} = make();
    await xp.attach(fakeClient({failWith}), {id: 'user-1'});
    xp.award('lesson_complete', 'a');
    assert.deepEqual(await xp.prepareSignOut(), {unsent: 1, discarded: 0});
  }
});

test('permanently refused awards do not count as unsent and are reported as discarded', async () => {
  const {xp} = make();
  await xp.attach(fakeClient({rejectKinds: ['too-old']}), {id: 'user-1'});
  xp.award('lesson_complete', 'too-old');
  assert.deepEqual(await xp.prepareSignOut(), {unsent: 0, discarded: 1});
});

test('clearUser removes the bucket and detaches', async () => {
  const {xp, store} = make();
  await xp.attach(fakeClient(), {id: 'user-1'});
  xp.award('lesson_complete', 'x');
  await xp.prepareSignOut();
  xp.clearUser('user-1');
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'], undefined);
  assert.equal(xp.getSnapshot().signedIn, false);
});

test('prepareSignOut never throws, even when the request itself throws', async () => {
  const {xp} = make();
  await xp.attach(fakeClient({respond: () => { throw Error('boom'); }}), {id: 'user-1'});
  xp.award('lesson_complete', 'a');
  assert.deepEqual(await xp.prepareSignOut(), {unsent: 1, discarded: 0});
});

test('pending awards upload in chunks of 50 rows', async () => {
  const {xp} = make(), client = fakeClient();
  for (let i = 0; i < 120; i++) xp.award('practice_correct', `q${i}`);
  await xp.attach(client, {id: 'user-1'});
  await xp.flush();
  const sizes = client.calls.map(c => c.rows.length);
  assert.deepEqual(sizes, [50, 50, 20]);
  assert.equal(sizes.reduce((a, b) => a + b, 0), 120);
  assert.equal(xp.getSnapshot().pending, 0);
});

test('a refused row inside a chunk is isolated; the other rows in the chunk and later chunks still go', async () => {
  const {xp} = make(), client = fakeClient({rejectKinds: ['q7']});
  for (let i = 0; i < 70; i++) xp.award('practice_correct', `q${i}`); // earned signed-out, so all pending at sign-in
  await xp.attach(client, {id: 'user-1'});
  await xp.flush();
  const s = xp.getSnapshot();
  assert.equal(s.pending, 0);
  assert.equal(s.unsynced, 1);
  const accepted = new Set(client.calls.filter(c => c.rows.length === 1 && c.rows[0].ref !== 'q7').map(c => c.rows[0].ref));
  assert.ok(accepted.has('q0') && accepted.has('q49'), 'rows of the failed chunk were retried singly');
  assert.ok(client.calls.some(c => c.rows.length === 20), 'the next chunk still went as a chunk');
});

test('a 54000 response pauses uploads until the next UTC midnight (for a UTC+10 clock) and survives a reload', async () => {
  const {xp, store, c} = make();
  c.set('2026-12-14T20:00:00+10:00'); // 10:00 UTC on the 14th; next UTC midnight is 10:00 on the 15th in UTC+10
  const client = fakeClient({respond: () => ({error: {code: '54000', message: 'xp_awards: quota'}})});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'a');
  await xp.flush();
  assert.equal(xp.getSnapshot().pending, 1);
  assert.equal(xp.getSnapshot().unsynced, 0);
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].quotaRetryAt, Date.UTC(2026, 11, 15) + 5 * 60000); // UTC midnight plus a few minutes of grace
  const calls = client.calls.length;
  c.set('2026-12-15T09:59:00+10:00'); // a new local day, but still the same UTC day
  await xp.flush();
  assert.equal(client.calls.length, calls);
  // A reload does not hammer the server either.
  const again = createXpStore({storage: () => store, now: c.now, events: null});
  await again.attach(client, {id: 'user-1'});
  await again.flush();
  assert.equal(client.calls.length, calls);
  c.set('2026-12-15T10:00:00+10:00'); // UTC midnight: still inside the grace
  await again.flush();
  assert.equal(client.calls.length, calls);
  c.set('2026-12-15T10:05:00+10:00'); // just past the grace
  await again.flush();
  assert.equal(client.calls.length, calls + 1);
  assert.equal(again.getSnapshot().pending, 1);
});

test('clearUser returns the awards it removed that were not on the server, including ones added after prepareSignOut', async () => {
  const {xp} = make();
  await xp.attach(fakeClient(), {id: 'user-1'});
  assert.deepEqual(await xp.prepareSignOut(), {unsent: 0, discarded: 0});
  xp.award('lesson_complete', 'late'); // earned during the sign-out flow
  assert.equal(xp.clearUser('user-1'), 1);
  assert.equal(xp.clearUser('user-1'), 0);
});

test('prepareSignOut gives up after 8 seconds and counts what is still pending', async () => {
  const {xp} = make();
  const client = fakeClient({respond: () => new Promise(() => {})});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'slow');
  const realSetTimeout = globalThis.setTimeout, delays = [];
  globalThis.setTimeout = (fn, ms, ...rest) => { delays.push(ms); return realSetTimeout(fn, ms >= 8000 ? 30 : ms, ...rest); };
  try {
    assert.deepEqual(await xp.prepareSignOut(), {unsent: 1, discarded: 0});
    assert.ok(delays.includes(8000));
  } finally { globalThis.setTimeout = realSetTimeout; }
});

test('switching owner during a slow pull starts a fresh pull for the new owner and drops the stale result', async () => {
  const {xp} = make();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const client = fakeClient({pull: async () => { await gate; return {data: [{kind: 'lesson_complete', ref: 'remote', xp: 20, day: '2026-12-13'}], error: null}; }});
  const first = xp.attach(client, {id: 'user-a'});
  const second = xp.attach(client, {id: 'user-b'});
  release();
  await Promise.all([first, second]);
  assert.equal(client.pulls.length, 2);
  const s = xp.getSnapshot();
  assert.equal(s.signedIn, true);
  assert.equal(s.total, 20); // user-b's pull merged
  assert.equal(xp.clearUser('user-a'), 0);
});

test('a failed pull is retried on the next focus, and not again once it worked', async () => {
  const listeners = {};
  const events = {addEventListener: (n, fn) => { listeners[n] = fn; }, removeEventListener() {}};
  const {xp} = make({events});
  const unsubscribe = xp.subscribe(() => {});
  let fail = true;
  const client = fakeClient({pull: () => (fail ? {data: null, error: {code: '', message: 'offline'}} : {data: [{kind: 'lesson_complete', ref: 'remote', xp: 20, day: '2026-12-13'}], error: null})});
  await xp.attach(client, {id: 'user-1'});
  assert.equal(xp.getSnapshot().total, 0);
  fail = false;
  listeners.focus();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(xp.getSnapshot().total, 20);
  const pulls = client.pulls.length;
  listeners.focus(); listeners.online();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(client.pulls.length, pulls);
  unsubscribe();
});

test('pull reads 1000 rows at a time until a short page', async () => {
  const {xp} = make();
  const page = n => Array.from({length: n}, (_, i) => ({kind: 'practice_correct', ref: `r${i}`, xp: 2, day: '2026-12-13'}));
  const client = fakeClient({pull: from => ({data: from === 0 ? page(1000) : page(5).map(r => ({...r, ref: `x${r.ref}`})), error: null})});
  await xp.attach(client, {id: 'user-1'});
  assert.deepEqual(client.pulls, [[0, 999], [1000, 1999]]);
  assert.equal(xp.getSnapshot().total, 1005 * 2);
});

test('a quota pause set by a far-ahead phone clock is capped at the real next UTC midnight once the clock is corrected', async () => {
  const {xp, store, c} = make();
  c.set('2026-12-21T12:00:00Z'); // the clock was a week ahead when the server answered 54000
  const client = fakeClient({respond: () => ({error: {code: '54000', message: 'xp_awards: quota'}})});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'a');
  await xp.flush();
  const calls = client.calls.length;
  c.set('2026-12-14T12:00:00Z'); // corrected
  await xp.flush();
  assert.equal(client.calls.length, calls); // still today's server day: wait
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].quotaRetryAt, Date.UTC(2026, 11, 15) + 5 * 60000);
  c.set('2026-12-15T00:06:00Z');
  await xp.flush();
  assert.equal(client.calls.length, calls + 1);
});

test('clearUser stops the signed-out learner\'s upload still in flight and the next learner starts fresh', async () => {
  const {xp} = make();
  const rows = [];
  let hang = true;
  const client = fakeClient({respond: batch => { rows.push(...batch.map(r => r.user_id)); return hang ? new Promise(() => {}) : {error: null}; }});
  await xp.attach(client, {id: 'user-a'});
  for (let i = 0; i < 120; i++) xp.award('practice_correct', 'q' + i);
  const stuck = xp.flush(); // first chunk hangs
  await new Promise(r => setTimeout(r, 5));
  xp.clearUser('user-a');
  await stuck.catch(() => {});
  const aRows = rows.filter(id => id === 'user-a').length;
  hang = false;
  await xp.attach(client, {id: 'user-b'});
  xp.award('lesson_complete', 'b1');
  await xp.flush();
  assert.equal(rows.filter(id => id === 'user-a').length, aRows); // no more of A's chunks after clearUser
  assert.equal(xp.getSnapshot().pending, 0); // B's award went up on a fresh request
});

test('a quota pause set by a clock a few hours ahead is capped at the real next UTC midnight', async () => {
  const {xp, store, c} = make();
  c.set('2026-12-15T02:00:00Z'); // 20 hours ahead of the real time
  const client = fakeClient({respond: () => ({error: {code: '54000', message: 'xp_awards: quota'}})});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'a');
  await xp.flush();
  c.set('2026-12-14T06:00:00Z'); // corrected
  await xp.flush();
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].quotaRetryAt, Date.UTC(2026, 11, 15) + 5 * 60000);
});
