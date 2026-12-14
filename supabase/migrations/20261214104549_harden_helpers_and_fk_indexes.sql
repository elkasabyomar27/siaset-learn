-- Security and performance hardening from the Supabase advisors (2026-12-14).
--
-- 1. The seven SECURITY DEFINER helpers that RLS policies use move from `public`
--    (reachable as /rest/v1/rpc/*) to `private` (not exposed by the API).
--    Policies refer to functions by OID, so every table and storage policy keeps
--    working unchanged. Signed-in users keep EXECUTE, which policy checks need.
--    Five functions name the helpers in their bodies, so they are recreated
--    below with `private.` references. Nothing else changes in them.
--
-- 2. The nine RPCs the app calls stay in `public` and callable by `authenticated`
--    on purpose: assignment_station_progress, grade_submission, join_class,
--    join_quiz, new_join_code, quiz_advance, quiz_answer, quiz_end,
--    start_quiz_session. Each one checks the caller through classroom_uid() or a
--    helper, and anon cannot execute any of them. The advisor will keep listing
--    these nine (lint 0029). That is expected.
--
-- 3. Covering indexes for the eight unindexed foreign keys.
--
-- 4. progress_ops policies: wrap auth.jwt() in its own select, so it runs once
--    per statement instead of once per row (lint 0003).

-- 1. Helpers -> private ------------------------------------------------------
grant usage on schema private to authenticated;

alter function public.assignment_class(uuid)                set schema private;
alter function public.hosts_quiz(uuid)                      set schema private;
alter function public.in_class(uuid)                        set schema private;
alter function public.is_teacher()                          set schema private;
alter function public.plays_quiz(uuid)                      set schema private;
alter function public.submission_folder_ok(text, boolean)   set schema private;
alter function public.teaches_class(uuid)                   set schema private;

-- Grants move with the functions. Restate them so the intent is explicit.
revoke all on function
  private.assignment_class(uuid), private.hosts_quiz(uuid), private.in_class(uuid),
  private.is_teacher(), private.plays_quiz(uuid),
  private.submission_folder_ok(text, boolean), private.teaches_class(uuid)
from public, anon;
grant execute on function
  private.assignment_class(uuid), private.hosts_quiz(uuid), private.in_class(uuid),
  private.is_teacher(), private.plays_quiz(uuid),
  private.submission_folder_ok(text, boolean), private.teaches_class(uuid)
to authenticated, service_role;

-- Bodies that call the helpers by name --------------------------------------
create or replace function public.assignment_station_progress(p_assignment uuid)
returns table(user_id uuid, display_name text, ops jsonb)
language sql stable security definer set search_path = '' as $function$
  with a as (
    select id, class_id, stations, public.station_lab_scenarios(stations) as labs
    from public.assignments
    where id = p_assignment and private.teaches_class(class_id)
  )
  select m.user_id, m.display_name, coalesce(jsonb_agg(p.op) filter (where p.op is not null), '[]'::jsonb)
  from a
  join public.class_members m on m.class_id = a.class_id
  left join public.progress_ops p on p.user_id = m.user_id and (
    (p.op->>'type' in ('lesson', 'resetLesson') and p.op->>'lessonId' = any(a.stations))
    or (p.op->>'type' = 'lab' and p.op->'record'->>'scenario' = any(a.labs))
  )
  group by m.user_id, m.display_name
$function$;

create or replace function public.grade_submission(p_assignment uuid, p_student uuid, p_grade text, p_feedback text)
returns void
language plpgsql security definer set search_path = '' as $function$
begin
  if not private.teaches_class(private.assignment_class(p_assignment)) then
    raise exception 'not_your_class' using errcode = '42501';
  end if;
  update public.submissions set grade = nullif(btrim(p_grade), ''), feedback = nullif(btrim(p_feedback), ''), graded_at = now()
  where assignment_id = p_assignment and user_id = p_student;
  if not found then raise exception 'submission_not_found' using errcode = 'P0002'; end if;
end $function$;

create or replace function public.new_join_code(p_class uuid)
returns text
language plpgsql security definer set search_path = '' as $function$
declare code text;
begin
  if not private.teaches_class(p_class) then raise exception 'not_your_class' using errcode = '42501'; end if;
  update public.classes set join_code = public.classroom_code(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789')
  where id = p_class returning join_code into code;
  return code;
end $function$;

create or replace function public.start_quiz_session(p_quiz uuid)
returns table(session_id uuid, pin text)
language plpgsql security definer set search_path = '' as $function$
declare uid uuid := public.classroom_uid(); q public.quizzes; new_id uuid; new_pin text;
begin
  select * into q from public.quizzes where id = p_quiz and teacher_id = uid;
  if q.id is null or not private.is_teacher() then raise exception 'not_your_quiz' using errcode = '42501'; end if;
  update public.quiz_sessions set status = 'finished', ended_at = now(), current = null
  where host_id = uid and status <> 'finished';
  for attempt in 1 .. 20 loop
    new_pin := public.classroom_code(6, '0123456789');
    begin
      insert into public.quiz_sessions (quiz_id, host_id, title, pin, question_count)
      values (q.id, uid, q.title, new_pin, jsonb_array_length(q.questions)) returning id into new_id;
      return query select new_id, new_pin;
      return;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'pin_unavailable' using errcode = '54000';
end $function$;

create or replace function private.submission_folder_ok(p_name text, p_student_only boolean)
returns boolean
language plpgsql stable security definer set search_path = '' as $function$
declare parts text[] := string_to_array(p_name, '/'); uid uuid := public.classroom_uid(); uuid_re text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if uid is null or array_length(parts, 1) <> 4 or parts[1] !~ uuid_re or parts[2] !~ uuid_re or parts[3] !~ uuid_re then
    return false;
  end if;
  if not exists (select 1 from public.assignments where id = parts[2]::uuid and class_id = parts[1]::uuid) then return false; end if;
  if parts[3]::uuid = uid and private.in_class(parts[1]::uuid) then return true; end if;
  return not p_student_only and private.teaches_class(parts[1]::uuid);
end $function$;

-- 3. Foreign-key indexes -----------------------------------------------------
create index if not exists classes_teacher_id_idx                 on public.classes (teacher_id);
create index if not exists learner_operations_contract_version_idx on public.learner_operations (contract_version);
create index if not exists quiz_answers_user_id_idx               on public.quiz_answers (user_id);
create index if not exists quiz_players_user_id_idx               on public.quiz_players (user_id);
create index if not exists quiz_sessions_host_id_idx              on public.quiz_sessions (host_id);
create index if not exists quiz_sessions_quiz_id_idx              on public.quiz_sessions (quiz_id);
create index if not exists quizzes_teacher_id_idx                 on public.quizzes (teacher_id);
create index if not exists submissions_user_id_idx                on public.submissions (user_id);

-- 4. progress_ops policies ---------------------------------------------------
alter policy progress_ops_owner_read on public.progress_ops
  using (user_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
alter policy progress_ops_owner_insert on public.progress_ops
  with check (user_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
