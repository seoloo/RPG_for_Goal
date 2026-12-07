-- Success heals a share of max HP instead of a flat 10 (docs/GAME_DESIGN.md "하루 약속과 보상").
--
-- A flat +10 shrinks as max HP grows (+5 per level): at Lv.20 (195 HP) one
-- missed 3-hour day (-100) took ten good days to heal. Now a successful day
-- heals ceil(10% of max HP): 10 at Lv.1, 15 at Lv.10, 20 at Lv.20, 25 at Lv.30.
-- Mirrors packages/core successHpRegen.

-- Same as 20261207150000, with success_hp_regen_percent instead of success_hp_regen.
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
    'success_hp_regen_percent', 10,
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

-- Same as 20261207150000, healing a share of the playing hero's max HP.
create or replace function app_private.settle_user_day(p_user uuid, p_day date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  g          record;
  v_streak   int;
  v_max_hp   int;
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
  select c.streak, c.max_hp into v_streak, v_max_hp from public.character_state c where c.user_id = p_user for update;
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
    v_hp := ceil(v_max_hp * app_private.b('success_hp_regen_percent') / 100)::int;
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
