-- XP awards for the phone app's streaks and XP (additive; nothing existing changes).
--
-- One row per (user, kind, ref): the client upserts with ignore-duplicates, so re-doing a
-- lesson can never farm XP. The server decides how much a kind is worth (the client's xp is
-- overwritten by a BEFORE INSERT trigger), rejects unknown kinds and days outside
-- [today - 30, today + 1], caps how many rows one user can add (300 inserted per day, 20000 in
-- total), treats a resend of an existing award as a no-op, and stamps created_at itself. Signed-in, non-anonymous users only; no update or delete.

create table public.xp_awards (
  user_id    uuid not null references auth.users on delete cascade,
  kind       text not null,
  ref        text not null,
  xp         int  not null,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);

create index xp_awards_user_day_idx on public.xp_awards (user_id, day);
create index xp_awards_user_created_idx on public.xp_awards (user_id, created_at);

alter table public.xp_awards enable row level security;

create policy xp_awards_select_own on public.xp_awards
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy xp_awards_insert_own on public.xp_awards
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

revoke all on public.xp_awards from anon, authenticated;
grant select, insert on public.xp_awards to authenticated;

-- Server-side rules. Runs before the row is checked against RLS or the primary key, so a
-- duplicate carrying an invalid day is rejected too (the client drops such rows).
create or replace function private.xp_awards_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  -- Before anything else, so the quota counts below cannot reveal another user's activity.
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'xp_awards: not allowed' using errcode = '42501';
  end if;
  -- A resend of an award that already exists: let ON CONFLICT DO NOTHING drop it, with no quota or day checks.
  if exists (select 1 from public.xp_awards where user_id = new.user_id and kind = new.kind and ref = new.ref) then
    return new;
  end if;
  new.xp := case new.kind
    when 'lesson_complete'  then 20
    when 'check_first_try'  then 10
    when 'check_correct'    then 5
    when 'lab_complete'     then 15
    when 'practice_correct' then 2
    else null
  end;
  if new.xp is null then
    raise exception 'xp_awards: unknown kind' using errcode = '23514';
  end if;
  if char_length(new.ref) > 200 then
    raise exception 'xp_awards: ref too long' using errcode = '23514';
  end if;
  -- Up to 30 days back (an offline phone catching up), one day ahead for learners in other time zones.
  if new.day < current_date - 30 or new.day > current_date + 1 then
    raise exception 'xp_awards: day out of range' using errcode = '23514';
  end if;
  -- Quotas, so one account cannot fill the table. The daily count is rows inserted today, whatever
  -- day they are dated, and uses the (user_id, created_at) index.
  if (select count(*) from public.xp_awards where user_id = new.user_id and created_at >= date_trunc('day', now())) >= 300
     or (select count(*) from public.xp_awards where user_id = new.user_id) >= 20000 then
    raise exception 'xp_awards: quota' using errcode = '54000';
  end if;
  new.created_at := now();
  return new;
end;
$function$;

revoke all on function private.xp_awards_before_insert() from public, anon, authenticated;

create trigger xp_awards_before_insert
  before insert on public.xp_awards
  for each row execute function private.xp_awards_before_insert();
