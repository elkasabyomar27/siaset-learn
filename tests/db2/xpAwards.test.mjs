import test from 'node:test';
import assert from 'node:assert/strict';
import {database, ownerA, ownerB} from './database.mjs';

function as(db, role, sub, sql, params = [], claims = {}) {
  return db.transaction(async tx => {
    await tx.exec(`set local role ${role}`);
    await tx.query("select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true)", [sub || '', JSON.stringify({sub, ...claims})]);
    return tx.query(sql, params);
  });
}
const insert = 'insert into public.xp_awards (user_id, kind, ref, xp, day) values ($1, $2, $3, $4, $5)';
const today = "to_char(current_date, 'YYYY-MM-DD')";
const dayOffset = async (db, offset) => (await db.query(`select to_char(current_date + ${offset}, 'YYYY-MM-DD') as d`)).rows[0].d;

test('an owner can add and read their own awards, and nobody else can', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await as(db, 'authenticated', ownerA, insert, [ownerA, 'lesson_complete', 'anatomy', 20, day]);
  await as(db, 'authenticated', ownerB, insert, [ownerB, 'lab_complete', 'tn5', 15, day]);
  const mine = async sub => (await as(db, 'authenticated', sub, 'select kind, ref from public.xp_awards order by ref')).rows.map(r => `${r.kind}:${r.ref}`);
  assert.deepEqual(await mine(ownerA), ['lesson_complete:anatomy']);
  assert.deepEqual(await mine(ownerB), ['lab_complete:tn5']);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerB, 'lesson_complete', 'x', 20, day]), /xp_awards: not allowed/);
  await assert.rejects(as(db, 'authenticated', ownerA, "update public.xp_awards set ref = 'y'"), /permission denied/);
  await assert.rejects(as(db, 'authenticated', ownerA, 'delete from public.xp_awards'), /permission denied/);
});

test('the server sets xp from the kind and ignores what the client sends', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  const expected = {lesson_complete: 20, check_first_try: 10, check_correct: 5, lab_complete: 15, practice_correct: 2};
  for (const kind of Object.keys(expected)) await as(db, 'authenticated', ownerA, insert, [ownerA, kind, 'r', 99999, day]);
  const rows = (await as(db, 'authenticated', ownerA, 'select kind, xp from public.xp_awards')).rows;
  assert.equal(rows.length, 5);
  for (const row of rows) assert.equal(row.xp, expected[row.kind], row.kind);
});

test('unknown kinds, over-long refs and out-of-range days are rejected', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  const add = (kind, ref, d) => as(db, 'authenticated', ownerA, insert, [ownerA, kind, ref, 5, d]);
  await assert.rejects(add('free_xp', 'a', day), /unknown kind/);
  await assert.rejects(add('lesson_complete', 'x'.repeat(201), day), /ref too long/);
  await add('lesson_complete', 'x'.repeat(200), day);
  await assert.rejects(add('lesson_complete', 'old', await dayOffset(db, -31)), /day out of range/);
  await assert.rejects(add('lesson_complete', 'future', await dayOffset(db, 2)), /day out of range/);
  await add('lesson_complete', 'last-month', await dayOffset(db, -30));
  await add('lesson_complete', 'two-days-ago', await dayOffset(db, -2));
  await add('lesson_complete', 'yesterday', await dayOffset(db, -1));
  await add('lesson_complete', 'tomorrow', await dayOffset(db, 1));
});

test('created_at is stamped by the server', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await as(db, 'authenticated', ownerA, 'insert into public.xp_awards (user_id, kind, ref, xp, day, created_at) values ($1, $2, $3, $4, $5, $6)',
    [ownerA, 'lesson_complete', 'stamp', 20, day, '2001-01-01T00:00:00Z']);
  const row = (await as(db, 'authenticated', ownerA, "select extract(year from created_at) as y from public.xp_awards where ref = 'stamp'")).rows[0];
  assert.ok(Number(row.y) >= 2026);
});

test('anonymous visitors and anonymous sessions cannot read or add awards', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await assert.rejects(as(db, 'anon', '', insert, [ownerA, 'lesson_complete', 'a', 20, day]), /permission denied/);
  await assert.rejects(as(db, 'anon', '', 'select * from public.xp_awards'), /permission denied/);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'lesson_complete', 'b', 20, day], {is_anonymous: true}), /row-level security/);
  await as(db, 'authenticated', ownerA, insert, [ownerA, 'lesson_complete', 'c', 20, day]);
  assert.equal((await as(db, 'authenticated', ownerA, 'select * from public.xp_awards', [], {is_anonymous: true})).rows.length, 1);
});

test('a duplicate award is a harmless no-op', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await as(db, 'authenticated', ownerA, insert, [ownerA, 'lesson_complete', 'dup', 20, day]);
  const again = await as(db, 'authenticated', ownerA, `${insert} on conflict do nothing returning ref`, [ownerA, 'lesson_complete', 'dup', 20, day]);
  assert.equal(again.rows.length, 0);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'lesson_complete', 'dup', 20, day]), /duplicate key/);
  assert.equal((await as(db, 'authenticated', ownerA, 'select * from public.xp_awards')).rows.length, 1);
});

test('one user is capped at 300 awards a day', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await as(db, 'authenticated', ownerA, `insert into public.xp_awards (user_id, kind, ref, xp, day)
    select $1, 'practice_correct', 'q' || n, 2, $2::date from generate_series(1, 300) n`, [ownerA, day]);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'practice_correct', 'q301', 2, day]), error => error.code === '54000' && /xp_awards: quota/.test(error.message));
  // The quota counts rows inserted today, whatever day the award is dated; another user is unaffected.
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'practice_correct', 'other-day', 2, await dayOffset(db, -1)]), error => error.code === '54000');
  await as(db, 'authenticated', ownerB, insert, [ownerB, 'practice_correct', 'q301', 2, day]);
});

test('the daily quota counts rows inserted today, not the award day, and old inserts do not count', async () => {
  const db = await database();
  const old = await dayOffset(db, -10);
  // 300 awards dated 10 days ago but inserted today fill today's quota.
  await as(db, 'authenticated', ownerA, `insert into public.xp_awards (user_id, kind, ref, xp, day)
    select $1, 'practice_correct', 'q' || n, 2, $2::date from generate_series(1, 300) n`, [ownerA, old]);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'practice_correct', 'new', 2, await dayOffset(db, 0)]), error => error.code === '54000');
  // Rows inserted yesterday do not count towards today.
  await db.query("update public.xp_awards set created_at = now() - interval '2 days' where user_id = $1", [ownerA]);
  await as(db, 'authenticated', ownerA, insert, [ownerA, 'practice_correct', 'new', 2, await dayOffset(db, 0)]);
});

test('resending an existing award after the quota is reached is a no-op, not an error', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await as(db, 'authenticated', ownerA, `insert into public.xp_awards (user_id, kind, ref, xp, day)
    select $1, 'practice_correct', 'q' || n, 2, $2::date from generate_series(1, 300) n`, [ownerA, day]);
  const resend = `${insert} on conflict do nothing returning ref`;
  assert.equal((await as(db, 'authenticated', ownerA, resend, [ownerA, 'practice_correct', 'q5', 2, day])).rows.length, 0);
  // Even with a day the server would otherwise refuse.
  assert.equal((await as(db, 'authenticated', ownerA, resend, [ownerA, 'practice_correct', 'q6', 2, await dayOffset(db, -90)])).rows.length, 0);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'practice_correct', 'q301', 2, day]), error => error.code === '54000');
});

test('one user is capped at 20000 awards in total', async () => {
  const db = await database();
  // Spread over 30 days and the 300/day cap: 30 days x 300 would only reach 9000, so fill as the owner role directly.
  await db.query(`alter table public.xp_awards disable trigger xp_awards_before_insert`);
  await db.query(`insert into public.xp_awards (user_id, kind, ref, xp, day)
    select $1, 'practice_correct', 'bulk' || n, 2, current_date - 5 from generate_series(1, 20000) n`, [ownerA]);
  await db.query(`alter table public.xp_awards enable trigger xp_awards_before_insert`);
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'practice_correct', 'one-more', 2, day]), error => error.code === '54000' && /xp_awards: quota/.test(error.message));
  await as(db, 'authenticated', ownerB, insert, [ownerB, 'practice_correct', 'fine', 2, day]);
});

test('inserting for another user fails with 42501 and never reveals their quota', async () => {
  const db = await database();
  const day = (await db.query(`select ${today} as d`)).rows[0].d;
  await as(db, 'authenticated', ownerB, `insert into public.xp_awards (user_id, kind, ref, xp, day)
    select $1, 'practice_correct', 'q' || n, 2, $2::date from generate_series(1, 300) n`, [ownerB, day]);
  for (const target of [ownerB, ownerA]) {
    const attempt = as(db, 'authenticated', ownerA, insert, [target === ownerB ? ownerB : ownerA, 'practice_correct', 'probe', 2, day]);
    if (target === ownerB) await assert.rejects(attempt, error => error.code === '42501' && !/quota/.test(error.message));
    else await attempt;
  }
});
