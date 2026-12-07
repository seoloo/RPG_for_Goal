-- A pause can have a last day, after which the goal counts again on its own
-- (docs/GAME_DESIGN.md "목표 일시 중단"). For an exam week: rest the other goals
-- up to the exam day and they come back the day after, with nothing to remember.
--
-- Still no way around today's promise: a new pause starts tomorrow, and a last
-- day only ever pauses days from tomorrow on. Moving the end of a running pause
-- is allowed: an earlier end is a resume (harder), a later end or no end pauses
-- days that are all after tomorrow (until_day >= tomorrow for any pause found).

drop function public.pause_goal(uuid);

-- Pauses an open goal from tomorrow, up to p_last_day (null: until resumed).
-- On a goal already resting (or resting until tomorrow at the latest) it moves
-- that pause's end instead. Returns the first paused day.
create function public.pause_goal(p_goal uuid, p_last_day date default null) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_from  date := v_today + 1;
  v_until date := p_last_day + 1;
  v_pause public.goal_pauses;
begin
  perform 1 from public.goals
   where id = p_goal and user_id = v_user and status = 'active' and closed_from is null
     for update;
  if not found then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  if p_last_day is not null and (p_last_day < v_today or p_last_day > v_today + 366) then
    raise exception 'last day out of range' using errcode = '22023';
  end if;

  -- a pause still resting tomorrow, or one ending tomorrow (resumed today)
  select * into v_pause from public.goal_pauses
   where goal_id = p_goal and (until_day is null or until_day >= v_from)
   order by from_day desc
   limit 1
     for update;

  if found then
    if p_last_day is null and v_pause.until_day is null then
      raise exception 'already paused' using errcode = '55000';
    end if;
    if v_until is not null and v_until <= v_pause.from_day then
      raise exception 'last day before the pause' using errcode = '22023';
    end if;
    update public.goal_pauses set until_day = v_until where id = v_pause.id;
    return v_pause.from_day;
  end if;

  if v_until is not null and v_until <= v_from then
    raise exception 'last day before the pause' using errcode = '22023';
  end if;
  insert into public.goal_pauses (user_id, goal_id, from_day, until_day) values (v_user, p_goal, v_from, v_until);
  return v_from;
end $$;
revoke all on function public.pause_goal(uuid, date) from public, anon;
grant execute on function public.pause_goal(uuid, date) to authenticated;

-- Same as 20261207180000, also for a pause with a last day still ahead:
-- resumes from tomorrow, or cancels a pause that has not started.
create or replace function public.resume_goal(p_goal uuid) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_pause public.goal_pauses;
begin
  -- still resting after tomorrow (a pause ending tomorrow is already resumed)
  select * into v_pause from public.goal_pauses
   where goal_id = p_goal and user_id = v_user and (until_day is null or until_day > v_today + 1)
   order by from_day desc
   limit 1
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
revoke all on function public.resume_goal(uuid) from public, anon;
grant execute on function public.resume_goal(uuid) to authenticated;
