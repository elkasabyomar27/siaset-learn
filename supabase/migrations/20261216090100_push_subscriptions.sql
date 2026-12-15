-- Web Push subscriptions for the streak-reminder edge function (additive; the client does not use this yet).
--
-- One row per (user, browser endpoint). Owners can read, add, change and remove their own rows; the edge
-- function runs with the service role, reads every row and is the only writer of last_sent_day. time_zone
-- is the learner's IANA zone: xp_awards.day is the learner's local day, so the function needs it to know
-- when it is 6pm for them. Signed-in, non-anonymous users only.

create table public.push_subscriptions (
  user_id       uuid not null references auth.users on delete cascade,
  endpoint      text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 2048),
  p256dh        text not null check (char_length(p256dh) between 1 and 200),
  auth          text not null check (char_length(auth) between 1 and 100),
  time_zone     text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  user_agent    text check (char_length(user_agent) <= 300),
  last_sent_day date,
  created_at    timestamptz not null default now(),
  primary key (user_id, endpoint)
);

create index push_subscriptions_last_sent_idx on public.push_subscriptions (last_sent_day);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy push_subscriptions_insert_own on public.push_subscriptions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy push_subscriptions_update_own on public.push_subscriptions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
-- Column grants keep last_sent_day (the function's bookkeeping) out of the browser's hands.
grant insert (user_id, endpoint, p256dh, auth, time_zone, user_agent) on public.push_subscriptions to authenticated;
grant update (p256dh, auth, time_zone, user_agent) on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- A handful of browsers per learner is plenty.
create function private.push_subscriptions_cap()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.push_subscriptions where user_id = new.user_id) >= 10 then
    raise exception 'push_subscriptions: too many' using errcode = '54000';
  end if;
  return new;
end $$;

revoke all on function private.push_subscriptions_cap() from public, anon, authenticated;

create trigger push_subscriptions_cap
  before insert on public.push_subscriptions
  for each row execute function private.push_subscriptions_cap();
