-- Pausing a goal for a while (docs/GAME_DESIGN.md "목표 일시 중단").
--
-- A paused goal has no commitment on its paused days: it is not in today's
-- list, not settled, not owed for free time or hard mode. Like every rule change
-- (AGENTS.md "예외 없음"), a pause starts on the NEXT game day: today's promise
-- stays, so a pause can never dodge today's settlement. Resuming also counts
-- from the next game day; resuming a pause that has not started yet cancels it.
-- The exam boss keeps its date: a pause does not stop the exam.

create table public.goal_pauses (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  goal_id    uuid not null references public.goals (id) on delete cascade,
  -- first paused game day
  from_day   date not null,
  -- first game day counted again; null while still paused
  until_day  date,
  created_at timestamptz not null default now(),
  check (until_day is null or until_day > from_day)
);
-- at most one open pause per goal
create unique index goal_pauses_one_open on public.goal_pauses (goal_id) where until_day is null;
create index goal_pauses_goal on public.goal_pauses (goal_id, from_day);

alter table public.goal_pauses enable row level security;
create policy "read own goal pauses" on public.goal_pauses for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.goal_pauses from anon;
revoke insert, update, delete, truncate on public.goal_pauses from authenticated;
grant select on public.goal_pauses to authenticated;

create function app_private.goal_paused_on(p_goal uuid, p_day date) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.goal_pauses p
     where p.goal_id = p_goal and p.from_day <= p_day
       and (p.until_day is null or p_day < p.until_day))
$$;
revoke all on function app_private.goal_paused_on(uuid, date) from public, anon, authenticated;

-- Same as 20261129000002, but no commitment on a paused day. Everything that
-- asks what a goal owes (settlement, today's status, free time, hard mode,
-- reminders) goes through here.
create or replace function app_private.target_minutes_for(p_goal uuid, p_day date) returns int
language sql stable set search_path = '' as $$
  select c.target_minutes
    from public.daily_commitments c
   where c.goal_id = p_goal and c.effective_from <= p_day
     and not app_private.goal_paused_on(p_goal, p_day)
   order by c.effective_from desc
   limit 1
$$;

-- Pauses an open goal from tomorrow. Returns that day.
create function public.pause_goal(p_goal uuid) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  v_from date := app_private.local_day(v_user, now()) + 1;
begin
  perform 1 from public.goals
   where id = p_goal and user_id = v_user and status = 'active' and closed_from is null
     for update;
  if not found then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  if exists (select 1 from public.goal_pauses where goal_id = p_goal and until_day is null) then
    raise exception 'already paused' using errcode = '55000';
  end if;
  -- a pause ending tomorrow at the earliest: drop a resume scheduled for tomorrow
  -- instead of stacking a new pause right after it
  if exists (select 1 from public.goal_pauses where goal_id = p_goal and until_day = v_from) then
    update public.goal_pauses set until_day = null where goal_id = p_goal and until_day = v_from;
    return v_from;
  end if;
  insert into public.goal_pauses (user_id, goal_id, from_day) values (v_user, p_goal, v_from);
  return v_from;
end $$;

-- Resumes a paused goal from tomorrow, or cancels a pause that has not started.
-- Returns the first game day the goal counts again (today when cancelled).
create function public.resume_goal(p_goal uuid) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_pause public.goal_pauses;
begin
  select * into v_pause from public.goal_pauses
   where goal_id = p_goal and user_id = v_user and until_day is null
     for update;
  if not found then
    raise exception 'not paused' using errcode = '55000';
  end if;
  if v_pause.from_day > v_today then
    delete from public.goal_pauses where id = v_pause.id;
    return v_today;
  end if;
  update public.goal_pauses set until_day = v_today + 1 where id = v_pause.id;
  return v_today + 1;
end $$;

revoke all on function public.pause_goal(uuid)  from public, anon;
revoke all on function public.resume_goal(uuid) from public, anon;
grant execute on function public.pause_goal(uuid)  to authenticated;
grant execute on function public.resume_goal(uuid) to authenticated;
