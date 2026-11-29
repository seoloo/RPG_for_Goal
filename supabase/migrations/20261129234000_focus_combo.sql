-- B. Focus combo (docs/GAME_DESIGN.md 6장).
-- Each session is cut into 30-minute blocks from its start. A block with no
-- distraction app overlapping it extends the chain; a distraction resets it.
-- The k-th clean block in a row pays combo_xp_per_step * min(k-1, combo_step_cap)
-- extra XP. Paid only on a successful day (no partial credit), at settlement.

create or replace function app_private.balance() returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'study_block_minutes', 30,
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
    'heartbeat_max_gap_seconds', 180,
    'signal_lost_damage_per_minute', 1,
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
    'combo_step_cap', 5
  )
$$;

alter table public.day_settlements add column combo_xp int not null default 0;

-- Mirrors packages/core comboBonusXp. Block windows are wall-clock from the
-- session start; only fully credited blocks count.
create function app_private.combo_bonus_xp(p_user uuid, p_goal uuid, p_day date) returns int
language plpgsql stable set search_path = '' as $$
declare
  s       record;
  i       int;
  blocks  int;
  chain   int;
  bonus   int := 0;
  w_start timestamptz;
  bm      int := app_private.b('study_block_minutes')::int;
  step    int := app_private.b('combo_xp_per_step')::int;
  cap     int := app_private.b('combo_step_cap')::int;
begin
  for s in
    select ss.started_at, ss.credited_seconds
      from public.study_sessions ss
     where ss.user_id = p_user and ss.goal_id = p_goal
       and app_private.local_day(p_user, ss.started_at) = p_day
     order by ss.started_at
  loop
    blocks := s.credited_seconds / (bm * 60);
    chain  := 0;
    for i in 0 .. blocks - 1 loop
      w_start := s.started_at + make_interval(mins => i * bm);
      if exists (
        select 1 from public.activity_events a
         where a.user_id = p_user
           and a.category = 'distraction'
           and a.started_at < w_start + make_interval(mins => bm)
           and a.ended_at > w_start
      ) then
        chain := 0;
      else
        chain := chain + 1;
        bonus := bonus + step * least(chain - 1, cap);
      end if;
    end loop;
  end loop;
  return bonus;
end $$;

-- Same as 20261129000002 plus the combo bonus on success.
create or replace function app_private.settle_goal_day(p_user uuid, p_goal uuid, p_day date, p_streak int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_target   int := app_private.target_minutes_for(p_goal, p_day);
  v_studied  int;
  v_blocks   int;
  v_missed   int;
  v_overtime int;
  v_combo    int := 0;
  v_xp       int := 0;
  v_hp       int := 0;
  v_success  boolean;
  bm         int := app_private.b('study_block_minutes')::int;
begin
  if v_target is null then
    return null; -- no commitment that day: nothing to settle
  end if;

  v_studied := app_private.studied_minutes_for(p_user, p_goal, p_day);
  v_success := v_studied >= v_target;
  v_blocks  := v_target / bm;

  if v_success then
    v_overtime := least((v_studied - v_target) / bm, app_private.b('overtime_block_cap')::int);
    v_combo := app_private.combo_bonus_xp(p_user, p_goal, p_day);
    v_xp := round(
              app_private.b('base_xp_per_block') * v_blocks
              * (1 + app_private.b('tier_bonus_per_extra_block') * (v_blocks - 1))
              * (1 + least(p_streak * app_private.b('streak_bonus_per_day'), app_private.b('streak_bonus_cap')))
            )::int
            + v_overtime * app_private.b('overtime_xp_per_block')::int
            + v_combo;
    v_hp := app_private.b('success_hp_regen')::int;
  else
    v_missed := ceil((v_target - v_studied)::numeric / bm)::int;
    v_hp := -(app_private.b('fail_base_damage')::int + app_private.b('fail_damage_per_missed_block')::int * v_missed);
  end if;

  insert into public.day_settlements
    (goal_id, local_day, user_id, target_minutes, studied_minutes, success, xp_delta, hp_delta, combo_xp)
  values (p_goal, p_day, p_user, v_target, v_studied, v_success, v_xp, v_hp, v_combo)
  on conflict (goal_id, local_day) do nothing;
  if not found then
    return null; -- already settled concurrently
  end if;

  perform app_private.apply_stat_event(
    p_user, v_xp, v_hp, case when v_success then 'day_success' else 'day_fail' end, p_goal, p_day);

  if v_success then
    perform app_private.roll_collectible(p_user);
  end if;
  return v_success;
end $$;

revoke all on function app_private.combo_bonus_xp(uuid, uuid, date) from public, anon, authenticated;
