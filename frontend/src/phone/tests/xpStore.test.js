import test from 'node:test';
import assert from 'node:assert/strict';
import {createXpStore, XP_STORAGE_KEY} from '../xp.js';

const clock = (iso = '2026-12-14T12:00:00') => { let t = new Date(iso); return {now: () => new Date(t), set: v => { t = new Date(v); }}; };
function memory() { const map = new Map(); return {getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map}; }
function fakeClient({failWith = null, rejectKinds = []} = {}) {
  const calls = [];
  return {calls, from: table => ({
    upsert: async (rows, options) => {
      calls.push({table, rows, options});
      if (failWith) return {error: failWith};
      if (rows.some(r => rejectKinds.includes(r.ref))) return {error: {code: '23514', message: 'xp_awards: day out of range'}};
      return {error: null};
    },
    select: () => ({order: () => ({limit: async () => ({data: failWith ? null : [{kind: 'lesson_complete', ref: 'remote', xp: 20, day: '2026-12-13'}], error: failWith})})}),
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

test('signing out uploads what is waiting, then clears that learner from this browser', async () => {
  const {xp, store} = make(), client = fakeClient();
  await xp.attach(client, {id: 'user-1'});
  client.calls.length = 0;
  xp.award('lesson_complete', 'last-minute');
  await xp.flushForSignOut();
  assert.ok(client.calls.some(call => call.rows?.some(r => r.ref === 'last-minute')));
  assert.ok(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1']);
  xp.clearUser('user-1');
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'], undefined);
  assert.equal(xp.getSnapshot().signedIn, false);
  assert.equal(xp.getSnapshot().total, 0);
});

test('sign-out is blocked, not hung, when the upload never answers', async () => {
  const {xp, store} = make();
  const client = {from: () => ({upsert: () => new Promise(() => {}), select: () => ({order: () => ({limit: () => new Promise(() => {})})})})};
  xp.attach(client, {id: 'user-1'}); // pull never answers either
  xp.award('lesson_complete', 'stuck');
  const started = Date.now();
  await assert.rejects(() => xp.flushForSignOut(50), /hasn't reached your account/);
  assert.ok(Date.now() - started < 1000);
  assert.ok(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].pending.length);
  assert.equal(xp.getSnapshot().signedIn, true);
});

test('sign-out is blocked when offline, and the unsent award is kept', async () => {
  const {xp, store} = make();
  const client = fakeClient({failWith: {code: '', message: 'Failed to fetch'}});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'offline');
  await assert.rejects(() => xp.flushForSignOut(), /hasn't reached your account/);
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].awards.filter(a => a.ref === 'kept' || a.ref === 'offline').length, 1);
});

test('permanently refused awards do not block sign-out and are reported', async () => {
  const {xp} = make();
  const client = fakeClient({rejectKinds: ['too-old']});
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'too-old');
  const result = await xp.flushForSignOut();
  assert.equal(result.discarded, 1);
});

test('a failed auth sign-out leaves the store attached and untouched', async () => {
  const {xp, store} = make();
  const client = fakeClient();
  await xp.attach(client, {id: 'user-1'});
  xp.award('lesson_complete', 'kept');
  await xp.flushForSignOut();
  // auth.signOut fails here, so clearUser is never called
  assert.equal(xp.getSnapshot().signedIn, true);
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'].awards.filter(a => a.ref === 'kept' || a.ref === 'offline').length, 1);
});

test('clearUser removes the bucket and detaches', async () => {
  const {xp, store} = make();
  await xp.attach(fakeClient(), {id: 'user-1'});
  xp.award('lesson_complete', 'x');
  await xp.flushForSignOut();
  xp.clearUser('user-1');
  assert.equal(JSON.parse(store.map.get(XP_STORAGE_KEY)).users['user-1'], undefined);
  assert.equal(xp.getSnapshot().signedIn, false);
});
