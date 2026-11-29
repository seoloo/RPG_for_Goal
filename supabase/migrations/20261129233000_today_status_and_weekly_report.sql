-- Read-only views of the game state, computed with the server clock.
-- Neither function changes anything; they exist so every client (home screen,
-- push reminders, weekly report) shows the same numbers the settlement will use.

-- -----------------------------------------------------------------------------
-- day boundaries
-- -----------------------------------------------------------------------------
-- Moment a game day ends (= the next day starts) for a user.
create function app_private.day_ends_at(p_user uuid, p_day date) returns timestamptz
language sql stable set search_path = '' as $$
  select ((p_day + 1)::timestamp + make_interval(hours => p.day_reset_hour)) at time zone p.timezone
  from public.profiles p
  where p.id = p_user
$$;

-- Per-goal progress for one game day (only goals that are settled that day).
create function app_private.goal_progress(p_user uuid, p_day date)
returns table (goal_id uuid, title text, target_minutes int, studied_minutes int)
language sql stable set search_path = '' as $$
  select g.id, g.title,
         app_private.target_minutes_for(g.id, p_day),
         app_private.studied_minutes_for(p_user, g.id, p_day)
    from public.goals g
   where g.user_id = p_user
     and (g.closed_from is null or p_day < g.closed_from)
     and app_private.target_minutes_for(g.id, p_day) is not null
   order by g.created_at
$$;

-- Today's plan in one call:
-- { local_day, day_ends_at, minutes_left_in_day, remaining_minutes, slack_minutes,
--   goals: [{ goal_id, title, target_minutes, studied_minutes, remaining_minutes }] }
-- slack_minutes = minutes left in the day - minutes still owed. At 0 the user
-- must study without a break until the reset to make it.
create function public.get_today_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user      uuid := app_private.require_user();
  v_day       date := app_private.local_day(v_user, now());
  v_ends      timestamptz := app_private.day_ends_at(v_user, v_day);
  v_left      int := greatest(0, floor(extract(epoch from (v_ends - now())) / 60))::int;
  v_goals     jsonb;
  v_remaining int;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
           'goal_id', gp.goal_id,
           'title', gp.title,
           'target_minutes', gp.target_minutes,
           'studied_minutes', gp.studied_minutes,
           'remaining_minutes', greatest(0, gp.target_minutes - gp.studied_minutes))), '[]'::jsonb),
         coalesce(sum(greatest(0, gp.target_minutes - gp.studied_minutes)), 0)::int
    into v_goals, v_remaining
    from app_private.goal_progress(v_user, v_day) gp;

  return jsonb_build_object(
    'local_day', v_day,
    'day_ends_at', v_ends,
    'minutes_left_in_day', v_left,
    'remaining_minutes', v_remaining,
    'slack_minutes', v_left - v_remaining,
    'goals', v_goals);
end $$;

-- -----------------------------------------------------------------------------
-- weekly report (Monday..Sunday game days)
-- -----------------------------------------------------------------------------
-- p_weeks_ago: 0 = this week, 1 = last week, ... (max 12)
-- { week_start, week_end, total_studied_minutes, success_days, fail_days,
--   xp_gained, hp_gained, hp_lost, deaths,
--   days: [{ day, target_minutes, studied_minutes, success (null = not settled), hp_delta, xp_delta }],
--   top_distractions: [{ app_key, minutes, hp_charged }] (top 3) }
create function public.get_weekly_report(p_weeks_ago int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_start date;
  v_end   date;
  v_days  jsonb;
  v_top   jsonb;
  v_stats record;
begin
  if p_weeks_ago is null or p_weeks_ago < 0 or p_weeks_ago > 12 then
    raise exception 'invalid week' using errcode = '22023';
  end if;
  v_start := v_today - (extract(isodow from v_today)::int - 1) - 7 * p_weeks_ago;
  v_end   := v_start + 6;

  with days as (
    select gs::date as day
      from generate_series(v_start::timestamp, v_end::timestamp, interval '1 day') gs
  ),
  progress as (
    select d.day,
           coalesce(sum(gp.target_minutes), 0)::int  as target_minutes,
           coalesce(sum(gp.studied_minutes), 0)::int as studied_minutes
      from days d
      left join lateral app_private.goal_progress(v_user, d.day) gp on true
     group by d.day
  ),
  settled as (
    select s.local_day as day, bool_and(s.success) as success
      from public.day_settlements s
     where s.user_id = v_user and s.local_day between v_start and v_end
     group by s.local_day
  ),
  deltas as (
    select coalesce(e.local_day, app_private.local_day(v_user, e.occurred_at)) as day,
           sum(e.xp_delta)::int as xp_delta,
           sum(e.hp_delta)::int as hp_delta
      from public.stat_events e
     where e.user_id = v_user
       -- cheap index range; the join on `day` below does the exact filtering
       and e.occurred_at >= v_start::timestamp at time zone 'UTC' - interval '2 days'
     group by 1
  )
  select jsonb_agg(jsonb_build_object(
           'day', p.day,
           'target_minutes', p.target_minutes,
           'studied_minutes', p.studied_minutes,
           'success', s.success,
           'xp_delta', coalesce(dl.xp_delta, 0),
           'hp_delta', coalesce(dl.hp_delta, 0)) order by p.day)
    into v_days
    from progress p
    left join settled s on s.day = p.day
    left join deltas dl on dl.day = p.day;

  select coalesce(sum(greatest(e.xp_delta, 0)), 0)::int as xp_gained,
         coalesce(sum(greatest(e.hp_delta, 0)), 0)::int as hp_gained,
         coalesce(-sum(least(e.hp_delta, 0)), 0)::int   as hp_lost,
         count(*) filter (where e.reason = 'death')::int  as deaths
    into v_stats
    from public.stat_events e
   where e.user_id = v_user
     and coalesce(e.local_day, app_private.local_day(v_user, e.occurred_at)) between v_start and v_end;

  select coalesce(jsonb_agg(t order by t.minutes desc), '[]'::jsonb)
    into v_top
    from (
      select a.app_key,
             ceil(sum(extract(epoch from (a.ended_at - a.started_at))) / 60)::int as minutes,
             sum(a.hp_charged)::int as hp_charged
        from public.activity_events a
       where a.user_id = v_user
         and a.category = 'distraction'
         and app_private.local_day(v_user, a.started_at) between v_start and v_end
       group by a.app_key
       order by minutes desc
       limit 3
    ) t;

  return jsonb_build_object(
    'week_start', v_start,
    'week_end', v_end,
    'total_studied_minutes', (select coalesce(sum((d ->> 'studied_minutes')::int), 0) from jsonb_array_elements(v_days) d),
    'success_days', (select count(*) from jsonb_array_elements(v_days) d where (d ->> 'success')::boolean),
    'fail_days', (select count(*) from jsonb_array_elements(v_days) d where not (d ->> 'success')::boolean),
    'xp_gained', v_stats.xp_gained,
    'hp_gained', v_stats.hp_gained,
    'hp_lost', v_stats.hp_lost,
    'deaths', v_stats.deaths,
    'days', v_days,
    'top_distractions', v_top);
end $$;

revoke all on function app_private.day_ends_at(uuid, date)   from public, anon, authenticated;
revoke all on function app_private.goal_progress(uuid, date) from public, anon, authenticated;

revoke all on function public.get_today_status()       from public, anon;
revoke all on function public.get_weekly_report(int)   from public, anon;
grant execute on function public.get_today_status()     to authenticated;
grant execute on function public.get_weekly_report(int) to authenticated;
