-- One settlement a day, however many goals (docs/GAME_DESIGN.md "목표가 여러 개일 때").
--
-- Each goal used to be settled on its own: three goals paid three rewards
-- (XP, +10 HP, a collectible roll each) or charged three fail penalties, and
-- the morning scene listed three results. Now the day is settled once:
--
--   * success = every goal with a commitment that day met its own target
--     (time on one goal still does not cover another);
--   * reward  = the commitment XP of the summed targets (at most 720 minutes,
--     the largest single target, so more goals never pay more than one could),
--     overtime over all goals (summed, still at most 8 blocks), the day's combo,
--     +10 HP once and one collectible roll;
--   * failure = the base damage once, plus the missed blocks of all goals together;
--   * one day_success / day_fail stat event, ref_id null.
--
-- day_settlements keeps one row per goal (its target, minutes, success, combo)
-- for the reports; from now on its xp_delta / hp_delta are 0, the day's change
-- lives in the stat event.

-- Same as 20261206120000, plus max_target_minutes (mirrors core maxTargetMinutes).
create or replace function app_private.balance() returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'study_block_minutes', 30,
    'max_target_minutes', 720,
    'base_xp_per_block', 100,
    'tier_bonus_per_extra_block', 0.1,
    'streak_bonus_per_day', 0.02,
    'streak_bonus_cap', 0.3,
    'overtime_xp_per_block', 50,
    'overtime_block_cap', 8,
    'success_hp_regen', 10,
    'fail_base_damage', 10,
    'fail_damage_per_missed_block', 15,
    'distraction_damage_per_minute_in_session', 2,
    'distraction_damage_per_minute_before_quota', 1,
    'distraction_damage_cap_per_event', 60,
    'detox_step_minutes', 30,
    'detox_max_minutes', 1440,
    'detox_damage_per_minute', 2,
    'study_video_daily_cap_minutes', 120,
    'study_keyword_max', 30,
    'heartbeat_max_gap_seconds', 180,
    'signal_lost_damage_per_minute', 0,
    'signal_lost_damage_cap', 30,
    'agent_missing_after_seconds', 300,
    'agent_missing_damage', 20,
    'stale_session_after_seconds', 600,
    'max_session_seconds', 43200,
    'base_max_hp', 100,
    'max_hp_per_level', 5,
    'level_curve_base', 100,
    'level_curve_exponent', 1.5,
    'max_level', 999,
    'death_xp_loss_ratio', 0.2,
    'revive_hp_ratio', 0.5,
    'combo_xp_per_step', 10,
    'combo_step_cap', 5,
    'boss_min_hours', 10,
    'boss_max_hours', 2000,
    'boss_min_days', 7,
    'boss_reward_base_xp', 300,
    'boss_reward_xp_per_hour', 10,
    'boss_reward_xp_cap', 3000,
    'boss_rage_days', 7
  )
$$;

-- Settles all of p_user's goals for p_day at once. Mirrors packages/core settleDay.
-- Returns null when there was nothing to settle (no commitment, or already settled).
create function app_private.settle_user_day(p_user uuid, p_day date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  g          record;
  v_streak   int;
  v_target   int;
  v_studied  int;
  v_combo    int;
  v_n        int := 0;
  v_sum      int := 0;
  v_missing  int := 0;
  v_over     int := 0;
  v_combo_d  int := 0;
  v_success  boolean := true;
  v_blocks   int;
  v_overtime int;
  v_xp       int := 0;
  v_hp       int := 0;
  bm         int := app_private.b('study_block_minutes')::int;
begin
  -- one settlement per user at a time; the streak is read under the same lock
  select c.streak into v_streak from public.character_state c where c.user_id = p_user for update;
  if exists (select 1 from public.day_settlements s where s.user_id = p_user and s.local_day = p_day) then
    return null;
  end if;

  for g in
    select id from public.goals
     where user_id = p_user and (closed_from is null or p_day < closed_from)
     order by created_at, id
  loop
    v_target := app_private.target_minutes_for(g.id, p_day);
    continue when v_target is null;
    v_studied := app_private.studied_minutes_for(p_user, g.id, p_day);
    v_combo   := app_private.combo_bonus_xp(p_user, g.id, p_day);

    v_n       := v_n + 1;
    v_sum     := v_sum + v_target;
    v_missing := v_missing + greatest(v_target - v_studied, 0);
    v_over    := v_over + greatest(v_studied - v_target, 0);
    v_combo_d := v_combo_d + v_combo;
    v_success := v_success and v_studied >= v_target;

    insert into public.day_settlements
      (goal_id, local_day, user_id, target_minutes, studied_minutes, success, xp_delta, hp_delta, combo_xp)
    values (g.id, p_day, p_user, v_target, v_studied, v_studied >= v_target, 0, 0, v_combo);
  end loop;

  if v_n = 0 then
    return null; -- no commitment that day: nothing to settle
  end if;

  if v_success then
    v_blocks   := least(v_sum, app_private.b('max_target_minutes')::int) / bm;
    v_overtime := least(v_over / bm, app_private.b('overtime_block_cap')::int);
    v_xp := round(
              app_private.b('base_xp_per_block') * v_blocks
              * (1 + app_private.b('tier_bonus_per_extra_block') * (v_blocks - 1))
              * (1 + least(coalesce(v_streak, 0) * app_private.b('streak_bonus_per_day'),
                           app_private.b('streak_bonus_cap')))
            )::int
            + v_overtime * app_private.b('overtime_xp_per_block')::int
            + v_combo_d;
    v_hp := app_private.b('success_hp_regen')::int;
  else
    -- the combo is paid only on a successful day: none recorded on a failed one
    update public.day_settlements set combo_xp = 0 where user_id = p_user and local_day = p_day;
    v_hp := -(app_private.b('fail_base_damage')::int
              + app_private.b('fail_damage_per_missed_block')::int * ceil(v_missing::numeric / bm)::int);
  end if;

  perform app_private.apply_stat_event(
    p_user, v_xp, v_hp, case when v_success then 'day_success' else 'day_fail' end, null, p_day);

  if v_success then
    perform app_private.roll_collectible(p_user);
  end if;
  return v_success;
end $$;

revoke all on function app_private.settle_user_day(uuid, date) from public, anon, authenticated;

-- Same as 20261202130000, with one settle_user_day per day instead of one
-- settle_goal_day per goal.
create or replace function app_private.settle_due_days() returns void
language plpgsql security definer set search_path = '' as $$
declare
  u       record;
  d       date;
  v_today date;
  v_res   boolean;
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

      v_res := app_private.settle_user_day(u.id, d);
      if v_res is not null then
        update public.character_state
           set streak = case when v_res then streak + 1 else 0 end
         where user_id = u.id;
      end if;

      perform app_private.check_bosses(u.id, d);
    end loop;
  end loop;
end $$;

-- Same as 20261206150000. A day event without a goal (ref_id null, from this
-- migration on) shows the whole day: goals, summed target and minutes, and the
-- minutes missing on the goals that fell short.
create or replace function public.get_stat_history(p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_limit int  := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_out   jsonb;
begin
  with ev as (
    select e.*,
           row_number() over (partition by e.occurred_at,
                                (e.reason in ('distraction_in_session', 'distraction_before_quota',
                                              'distraction_in_detox'))
                              order by e.id) as k
      from public.stat_events e
     where e.user_id = v_user
     order by e.occurred_at desc, e.id desc
     limit v_limit
  ),
  acts as (
    select a.created_at, a.app_key, a.started_at, a.ended_at,
           row_number() over (partition by a.created_at order by a.id) as k
      from public.activity_events a
     where a.user_id = v_user
       and a.hp_charged > 0
       and a.created_at >= (select min(occurred_at) from ev)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'occurred_at', ev.occurred_at,
           'reason',      ev.reason,
           'xp_delta',    ev.xp_delta,
           'hp_delta',    ev.hp_delta,
           'detail',      case
             when ev.reason in ('distraction_in_session', 'distraction_before_quota', 'distraction_in_detox') then
               (select jsonb_build_object(
                         'app_key', a.app_key,
                         'minutes', app_private.charged_minutes(a.ended_at - a.started_at),
                         'started_at', a.started_at)
                  from acts a where a.created_at = ev.occurred_at and a.k = ev.k)
             when ev.reason = 'signal_lost' then
               (select jsonb_build_object(
                         'goal_title', g.title,
                         'minutes', (-ev.hp_delta) / greatest(1, app_private.b('signal_lost_damage_per_minute')::int),
                         'capped', -ev.hp_delta >= app_private.b('signal_lost_damage_cap')::int)
                  from public.study_sessions s join public.goals g on g.id = s.goal_id
                 where s.id = ev.ref_id)
             when ev.reason = 'agent_missing' then
               (select jsonb_build_object('device_name', d.name, 'goal_title', g.title)
                  from public.study_sessions s
                  join public.goals g on g.id = s.goal_id
                  left join public.device_presence_violations v on v.session_id = s.id
                  left join public.devices d on d.id = v.device_id
                 where s.id = ev.ref_id
                 limit 1)
             when ev.reason = 'agent_missing_detox' then
               (select jsonb_build_object('device_name', d.name)
                  from public.detox_sessions x
                  left join public.devices d on d.id = x.agent_missing_device_id
                 where x.id = ev.ref_id)
             when ev.reason in ('day_fail', 'day_success') and ev.ref_id is null then
               (select jsonb_build_object(
                         'goal_count', count(*),
                         'failed_goals', count(*) filter (where not ds.success),
                         'target_minutes', sum(ds.target_minutes),
                         'studied_minutes', sum(ds.studied_minutes),
                         'missing_minutes', sum(greatest(ds.target_minutes - ds.studied_minutes, 0)))
                  from public.day_settlements ds
                 where ds.user_id = v_user and ds.local_day = ev.local_day)
             when ev.reason in ('day_fail', 'day_success') then
               (select jsonb_build_object(
                         'goal_title', g.title,
                         'target_minutes', ds.target_minutes,
                         'studied_minutes', ds.studied_minutes)
                  from public.goals g
                  left join public.day_settlements ds on ds.goal_id = g.id and ds.local_day = ev.local_day
                 where g.id = ev.ref_id)
             when ev.reason = 'boss_defeated' then
               (select jsonb_build_object('goal_title', g.title) from public.goals g where g.id = ev.ref_id)
           end
         ) order by ev.occurred_at desc, ev.id desc), '[]'::jsonb)
    into v_out
    from ev;
  return v_out;
end $$;

-- The per-goal settlement is no longer called.
drop function app_private.settle_goal_day(uuid, uuid, date, int);
