-- Study sessions that run across the end of a game day are split there.
--
-- Credit belongs to the game day a session started on. A session started at
-- 08:52 and still running at 09:10 used to give all its time to the finished
-- day, and that day's settlement waited until the session ended. Now the part
-- after the day end moves to the new day: the finished part is kept as a
-- completed copy (start .. day end), and the running row (same id, so the app's
-- heartbeats keep working) restarts at the day end with the credit earned after
-- it. Runs from the 5-minute maintenance (before settling) and from every
-- heartbeat / end of the session's owner.

create function app_private.rollover_sessions(p_user uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s      public.study_sessions;
  v_end  timestamptz;
  v_post int;
begin
  for s in
    select * from public.study_sessions
     where status = 'active' and (p_user is null or user_id = p_user)
     for update
  loop
    v_end := app_private.day_ends_at(s.user_id, app_private.local_day(s.user_id, s.started_at));
    continue when now() < v_end;

    -- Heartbeats credit continuous time, so what was credited after the day end
    -- is at most the stretch from the day end to the last heartbeat.
    v_post := least(s.credited_seconds,
                    greatest(0, floor(extract(epoch from (s.last_heartbeat_at - v_end))))::int);

    insert into public.study_sessions
      (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
    values
      (s.user_id, s.goal_id, s.device_id, s.started_at, least(s.last_heartbeat_at, v_end), v_end,
       s.credited_seconds - v_post, 'completed');

    update public.study_sessions
       set started_at = v_end, credited_seconds = v_post
     where id = s.id;
  end loop;
end $$;

revoke all on function app_private.rollover_sessions(uuid) from public, anon, authenticated;

-- Same as 20261129235000 plus the rollover first.
create or replace function app_private.settle_due_days() returns void
language plpgsql security definer set search_path = '' as $$
declare
  u        record;
  g        record;
  d        date;
  v_today  date;
  v_streak int;
  v_any    boolean;
  v_all_ok boolean;
  v_res    boolean;
begin
  -- split sessions running across a day end first, so the finished day has all its time
  perform app_private.rollover_sessions();

  for u in select p.id, p.created_at from public.profiles p loop
    v_today := app_private.local_day(u.id, now());

    for d in
      select gs::date
        from generate_series(
               greatest(v_today - 7, app_private.local_day(u.id, u.created_at))::timestamp,
               (v_today - 1)::timestamp,
               interval '1 day') gs
    loop
      -- after the rollover above this only happens if day_ends_at is still ahead
      -- for that session (cannot for a past day); kept as a safety net
      continue when exists (
        select 1 from public.study_sessions s
         where s.user_id = u.id and s.status = 'active'
           and app_private.local_day(u.id, s.started_at) = d);

      select c.streak into v_streak from public.character_state c where c.user_id = u.id;
      v_any := false;
      v_all_ok := true;

      for g in
        select id from public.goals
         where user_id = u.id and (closed_from is null or d < closed_from)
      loop
        v_res := app_private.settle_goal_day(u.id, g.id, d, v_streak);
        if v_res is not null then
          v_any := true;
          v_all_ok := v_all_ok and v_res;
        end if;
      end loop;

      if v_any then
        update public.character_state
           set streak = case when v_all_ok then streak + 1 else 0 end
         where user_id = u.id;
      end if;

      perform app_private.check_bosses(u.id, d);
    end loop;
  end loop;
end $$;

-- Same as 20261129000002 plus the rollover first.
create or replace function public.session_heartbeat(p_session uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); s public.study_sessions;
begin
  if not exists (select 1 from public.study_sessions where id = p_session and user_id = v_user) then
    raise exception 'unknown session' using errcode = '42501';
  end if;
  perform app_private.rollover_sessions(v_user);
  s := app_private.credit_session(p_session);
  return s.credited_seconds;
end $$;

create or replace function public.end_session(p_session uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); s public.study_sessions;
begin
  if not exists (select 1 from public.study_sessions where id = p_session and user_id = v_user) then
    raise exception 'unknown session' using errcode = '42501';
  end if;
  perform app_private.rollover_sessions(v_user);
  s := app_private.credit_session(p_session, 'completed');
  return s.credited_seconds;
end $$;
