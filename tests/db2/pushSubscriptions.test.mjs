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
const insert = 'insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, time_zone) values ($1,$2,$3,$4,$5)';
const sub = (n = 1) => `https://push.example/send/${n}`;

test('owners add, read, change and remove their own subscriptions and nobody else\'s', async () => {
  const db = await database();
  await as(db, 'authenticated', ownerA, insert, [ownerA, sub(), 'key', 'secret', 'Africa/Cairo']);
  await as(db, 'authenticated', ownerB, insert, [ownerB, sub(2), 'key', 'secret', 'UTC']);
  assert.deepEqual((await as(db, 'authenticated', ownerA, 'select endpoint, time_zone from public.push_subscriptions')).rows, [{endpoint: sub(), time_zone: 'Africa/Cairo'}]);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerB, sub(3), 'k', 'a', 'UTC']), /row-level security/);
  await as(db, 'authenticated', ownerA, "update public.push_subscriptions set time_zone = 'Europe/London'");
  assert.equal((await db.query("select time_zone from public.push_subscriptions where user_id = $1", [ownerB])).rows[0].time_zone, 'UTC');
  assert.equal((await db.query("select time_zone from public.push_subscriptions where user_id = $1", [ownerA])).rows[0].time_zone, 'Europe/London');
  await as(db, 'authenticated', ownerA, 'delete from public.push_subscriptions');
  assert.equal((await db.query('select * from public.push_subscriptions')).rows.length, 1);
});

test('the browser cannot write last_sent_day, but the service role (the edge function) can', async () => {
  const db = await database();
  await assert.rejects(as(db, 'authenticated', ownerA, 'insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, last_sent_day) values ($1,$2,$3,$4,current_date)', [ownerA, sub(), 'k', 'a']), /permission denied/);
  await as(db, 'authenticated', ownerA, insert, [ownerA, sub(), 'k', 'a', 'UTC']);
  await assert.rejects(as(db, 'authenticated', ownerA, 'update public.push_subscriptions set last_sent_day = current_date'), /permission denied/);
  await as(db, 'service_role', null, 'update public.push_subscriptions set last_sent_day = current_date');
  assert.equal((await as(db, 'service_role', null, 'select * from public.push_subscriptions')).rows.length, 1);
});

test('anonymous visitors and anonymous sessions are kept out', async () => {
  const db = await database();
  await assert.rejects(as(db, 'anon', '', insert, [ownerA, sub(), 'k', 'a', 'UTC']), /permission denied/);
  await assert.rejects(as(db, 'anon', '', 'select * from public.push_subscriptions'), /permission denied/);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, sub(), 'k', 'a', 'UTC'], {is_anonymous: true}), /row-level security/);
});

test('endpoints must be https, and a learner keeps at most ten browsers', async () => {
  const db = await database();
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, 'http://push.example/x', 'k', 'a', 'UTC']), /check constraint/);
  for (let n = 1; n <= 10; n++) await as(db, 'authenticated', ownerA, insert, [ownerA, sub(n), 'k', 'a', 'UTC']);
  await assert.rejects(as(db, 'authenticated', ownerA, insert, [ownerA, sub(11), 'k', 'a', 'UTC']), /too many/);
  await as(db, 'authenticated', ownerB, insert, [ownerB, sub(1), 'k', 'a', 'UTC']);
});
