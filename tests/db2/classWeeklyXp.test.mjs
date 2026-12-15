import test from 'node:test';
import assert from 'node:assert/strict';
import {database, ownerA as teacher, ownerB as bee} from './database.mjs';

const cy = '44444444-4444-4444-8444-444444444444';
const outsider = '55555555-5555-4555-8555-555555555555';
function as(db, sub, sql, params = [], claims = {}) {
  return db.transaction(async tx => {
    await tx.exec(`set local role ${sub ? 'authenticated' : 'anon'}`);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true)", [sub || '', JSON.stringify({sub, ...claims})]);
    return tx.query(sql, params);
  });
}
const rows = async (db, sub, cls, claims) => (await as(db, sub, 'select * from public.class_weekly_xp($1)', [cls], claims)).rows;
const award = (db, sub, kind, ref, offset = 0) => as(db, sub, "insert into public.xp_awards (user_id, kind, ref, xp, day) values ($1,$2,$3,0,current_date + $4::int)", [sub, kind, ref, offset]);

async function setup() {
  const db = await database();
  await db.exec(`insert into auth.users values ('${cy}'), ('${outsider}')`);
  await db.query("insert into public.teacher_requests (user_id, display_name, status) values ($1,'Teacher','approved')", [teacher]);
  const cls = (await as(db, teacher, "insert into public.classes (name) values ('Bio 1') returning id, join_code")).rows[0];
  await as(db, bee, 'select * from public.join_class($1,$2)', [cls.join_code, 'Bee']);
  await as(db, cy, 'select * from public.join_class($1,$2)', [cls.join_code, 'Cy']);
  return {db, cls: cls.id, code: cls.join_code};
}

test('a member sees the ranking: own name, "Classmate N" for the others, and is_me on their row', async () => {
  const {db, cls} = await setup();
  await award(db, bee, 'lesson_complete', 'a');
  await award(db, bee, 'lab_complete', 'tn5');
  await award(db, cy, 'lesson_complete', 'b');
  assert.deepEqual(await rows(db, bee, cls), [{display_name: 'Bee', xp: 35, is_me: true}, {display_name: 'Classmate 2', xp: 20, is_me: false}]);
  assert.deepEqual(await rows(db, cy, cls), [{display_name: 'Classmate 1', xp: 35, is_me: false}, {display_name: 'Cy', xp: 20, is_me: true}]);
});

test('the real names of classmates never reach a student, and a student with no XP only sees themselves among the zeros', async () => {
  const {db, cls} = await setup();
  await award(db, bee, 'lesson_complete', 'a');
  const mine = await rows(db, cy, cls);
  assert.deepEqual(mine.map(r => r.display_name), ['Classmate 1', 'Cy']);
  assert.ok(!JSON.stringify(mine).includes('Bee'));
  assert.deepEqual(mine.map(r => r.xp), [20, 0]);
});

test('the teacher sees real names for the whole class, including students with no XP', async () => {
  const {db, cls} = await setup();
  await award(db, cy, 'practice_correct', 'p');
  assert.deepEqual(await rows(db, teacher, cls), [{display_name: 'Cy', xp: 2, is_me: false}, {display_name: 'Bee', xp: 0, is_me: false}]);
});

test('only this ISO week counts: older days are left out, and so is other classes', async () => {
  const {db, cls} = await setup();
  await award(db, bee, 'lesson_complete', 'this-week');
  await award(db, bee, 'check_first_try', 'old', -8);   // always before this week's Monday
  await award(db, cy, 'lesson_complete', 'old-too', -14);
  assert.deepEqual((await rows(db, bee, cls)).map(r => [r.display_name, r.xp]), [['Bee', 20]]);
  assert.deepEqual((await rows(db, teacher, cls)).map(r => [r.display_name, r.xp]), [['Bee', 20], ['Cy', 0]]);
  const week = (await db.query("select (date_trunc('week', now() at time zone 'utc'))::date as d, extract(isodow from (date_trunc('week', now() at time zone 'utc'))::date) as dow")).rows[0];
  assert.equal(Number(week.dow), 1); // the week starts on Monday
});

test('someone who is not in the class, or not signed in, gets an error and no data', async () => {
  const {db, cls} = await setup();
  await award(db, bee, 'lesson_complete', 'a');
  await assert.rejects(rows(db, outsider, cls), /not_in_class/);
  await assert.rejects(rows(db, bee, '99999999-9999-4999-8999-999999999999'), /not_in_class/);
  await assert.rejects(rows(db, bee, cls, {is_anonymous: true}), /sign_in_required/);
  await assert.rejects(rows(db, null, cls), /permission denied/);
});

test('the function is a security-definer RPC for signed-in users only, with an empty search path', async () => {
  const db = await database();
  const {rows: [fn]} = await db.query(`select p.prosecdef, p.proconfig, has_function_privilege('anon', p.oid, 'execute') as anon,
    has_function_privilege('authenticated', p.oid, 'execute') as authed, has_function_privilege('public', p.oid, 'execute') as everyone
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'class_weekly_xp'`);
  assert.equal(fn.prosecdef, true);
  assert.ok(fn.proconfig.includes('search_path=""'));
  assert.deepEqual([fn.anon, fn.authed, fn.everyone], [false, true, false]);
});
