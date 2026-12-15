import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import webpush from 'npm:web-push@3.6.7';

// STREAK REMINDER (design; not deployed, not scheduled, and the app does not subscribe anyone yet).
//
// Sends one Web Push per learner per local day to people whose streak is at risk: they were active yesterday
// (their local day), have earned nothing today, and it is between 6pm and 10pm where they are. It reads
// public.xp_awards and public.push_subscriptions with the service role, so it must only run from a trusted
// schedule (pg_cron + pg_net, see supabase/README.md "Streak reminders").
//
// Secrets (supabase secrets set …):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY   from `npx web-push generate-vapid-keys`
//   VAPID_SUBJECT                         mailto:you@example.org or the site URL
//   STREAK_REMINDER_SECRET                shared secret the cron job sends as `Authorization: Bearer <secret>`
//   SIASET_APP_ORIGIN                     optional: the site origin used for the notification link
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.

const env = (name: string) => Deno.env.get(name) || '';
const REMIND_FROM = 18, REMIND_BEFORE = 22; // the learner's local hours
const LOOKBACK_DAYS = 60;                   // enough to count a long streak
const PAGE = 500;
const USER_CHUNK = 50; // keeps the in() filter short
const AWARD_PAGE = 1000; // matches max_rows in supabase/config.toml

const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}});

type Sub = {user_id: string; endpoint: string; p256dh: string; auth: string; time_zone: string; last_sent_day: string | null};

/** The learner's local calendar day (YYYY-MM-DD) and hour for an instant, in their IANA time zone. */
export function localClock(now: Date, timeZone: string) {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit'}).formatToParts(now).map(p => [p.type, p.value]));
    return {day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour)};
  } catch {
    return localClock(now, 'UTC'); // an unknown zone name falls back to UTC
  }
}

const dayNumber = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

/** Same rule as the app (xpMath.summarize): at risk = a streak that ends yesterday, with nothing earned today. */
export function streakAtRisk(days: Set<number>, today: string) {
  const t = dayNumber(today);
  if (days.has(t) || !days.has(t - 1)) return {atRisk: false, streak: 0};
  let streak = 0;
  while (days.has(t - 1 - streak)) streak += 1;
  return {atRisk: true, streak};
}

async function handle(request: Request) {
  if (request.method !== 'POST') return new Response('method not allowed', {status: 405});
  const secret = env('STREAK_REMINDER_SECRET');
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('unauthorized', {status: 401});
  if (!env('VAPID_PUBLIC_KEY') || !env('VAPID_PRIVATE_KEY') || !env('VAPID_SUBJECT')) return new Response('push is not configured', {status: 503});
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));

  const now = new Date();
  const origin = env('SIASET_APP_ORIGIN').replace(/\/$/, '');
  const result = {checked: 0, sent: 0, removed: 0, failed: 0};
  // Dead endpoints are deleted after the loop, so deleting never shifts the pages being read.
  const dead: Sub[] = [];
  for (let from = 0; ; from += PAGE) {
    const {data, error} = await admin.from('push_subscriptions').select('user_id, endpoint, p256dh, auth, time_zone, last_sent_day').order('user_id').order('endpoint').range(from, from + PAGE - 1);
    if (error) return new Response(error.message, {status: 500});
    const subs = (data ?? []) as Sub[];
    // Only subscriptions for which it is evening now and nothing was sent today.
    const due = subs.filter(sub => { const clock = localClock(now, sub.time_zone); return clock.hour >= REMIND_FROM && clock.hour < REMIND_BEFORE && sub.last_sent_day !== clock.day; });
    result.checked += due.length;
    const users = [...new Set(due.map(sub => sub.user_id))];
    const awards = new Map<string, Set<number>>();
    if (users.length) {
      const since = new Date(now.getTime() - LOOKBACK_DAYS * 86400000).toISOString().slice(0, 10);
      // Small user chunks, each paged in a fixed order until a short page, so the server's row cap never drops days.
      for (let u = 0; u < users.length; u += USER_CHUNK) {
        const chunk = users.slice(u, u + USER_CHUNK);
        for (let at = 0; ; at += AWARD_PAGE) {
          const {data: rows, error: awardError} = await admin.from('xp_awards').select('user_id, day').in('user_id', chunk).gte('day', since).order('user_id').order('day').order('kind').order('ref').range(at, at + AWARD_PAGE - 1);
          if (awardError) return new Response(awardError.message, {status: 500});
          for (const row of rows ?? []) { if (!awards.has(row.user_id)) awards.set(row.user_id, new Set()); awards.get(row.user_id)!.add(dayNumber(row.day)); }
          if ((rows ?? []).length < AWARD_PAGE) break;
        }
      }
    }
    for (const sub of due) {
      const today = localClock(now, sub.time_zone).day;
      const {atRisk, streak} = streakAtRisk(awards.get(sub.user_id) ?? new Set(), today);
      if (!atRisk) continue;
      const payload = JSON.stringify({title: `Keep your ${streak}-day streak`, body: 'One station or a quick review is enough.', url: `${origin}/learn`, tag: 'siaset-streak'});
      try {
        await webpush.sendNotification({endpoint: sub.endpoint, keys: {p256dh: sub.p256dh, auth: sub.auth}}, payload, {TTL: 4 * 3600, urgency: 'low'});
        await admin.from('push_subscriptions').update({last_sent_day: today}).eq('user_id', sub.user_id).eq('endpoint', sub.endpoint);
        result.sent += 1;
      } catch (error) {
        const status = (error as {statusCode?: number}).statusCode;
        if (status === 404 || status === 410) dead.push(sub);
        else result.failed += 1; // a temporary failure is retried by the next hourly run
      }
    }
    if (subs.length < PAGE) break;
  }
  for (const sub of dead) { await admin.from('push_subscriptions').delete().eq('user_id', sub.user_id).eq('endpoint', sub.endpoint); result.removed += 1; }
  return Response.json(result);
}

Deno.serve(handle);
