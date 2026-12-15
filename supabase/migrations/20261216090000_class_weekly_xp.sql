-- Class leaderboard for the phone app: this week's XP per student (additive; nothing existing changes).
--
-- public.class_weekly_xp(p_class) ranks the members of a class by the XP they earned in the current ISO week
-- (Monday 00:00 UTC through Sunday), counted from public.xp_awards.day. Only a member of the class or its
-- teacher may call it. Classmates cannot read each other's roster rows (class_members_read), so a student
-- sees their own name and "Classmate N" for everyone else (N is the rank); the teacher, who can already read
-- the roster, sees real names. Students with no XP this week are left out of a student's view; the teacher
-- sees the whole class.

create function public.class_weekly_xp(p_class uuid)
returns table (display_name text, xp int, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.classroom_uid();
  as_teacher boolean;
  week_start date := (date_trunc('week', now() at time zone 'utc'))::date;
begin
  if uid is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  as_teacher := private.teaches_class(p_class);
  if not as_teacher and not private.in_class(p_class) then
    raise exception 'not_in_class' using errcode = '42501';
  end if;
  return query
  with totals as (
    select m.user_id, m.display_name as real_name, coalesce(sum(a.xp), 0)::int as total
    from public.class_members m
    left join public.xp_awards a
      on a.user_id = m.user_id and a.day >= week_start and a.day < week_start + 7
    where m.class_id = p_class
    group by m.user_id, m.display_name
  ), ranked as (
    -- Ties by id, never by name: the order must not hint at names hidden from students.
    select t.*, row_number() over (order by t.total desc, t.user_id) as rank
    from totals t
  )
  select case when as_teacher or r.user_id = uid then r.real_name else 'Classmate ' || r.rank end,
         r.total,
         r.user_id = uid
  from ranked r
  where as_teacher or r.total > 0 or r.user_id = uid
  order by r.rank;
end $$;

revoke all on function public.class_weekly_xp(uuid) from public, anon;
grant execute on function public.class_weekly_xp(uuid) to authenticated, service_role;
