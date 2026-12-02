-- A lost study signal no longer costs HP (docs/GAME_DESIGN.md ch.4).
--
-- A PWA cannot tell a locked screen from a switch to another app: both just stop
-- the heartbeats. Charging for the gap punished locking the phone by mistake.
-- Now the gap is simply not credited as study time (heartbeat_max_gap_seconds
-- stays 180); opening a distraction app is still charged on its own through
-- record_activity (iPhone Shortcuts, PC agent).
--
-- signal_lost_damage_per_minute 1 -> 0. credit_session computes 0 damage and
-- apply_stat_event skips zero events, so no new 'signal_lost' rows appear.
-- get_stat_history still shows old rows right (it divides by greatest(1, rate)).
--
-- Also refunds the signal_lost charges of game day 2026-12-02 onward (the day
-- that prompted the change), once, as 'correction' events on the same session.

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

do $$
declare
  v record;
begin
  for v in
    select e.user_id, e.ref_id, e.local_day, sum(-e.hp_delta)::int as lost
      from public.stat_events e
     where e.reason = 'signal_lost' and e.local_day >= date '2026-12-02' and e.hp_delta < 0
       and not exists (select 1 from public.stat_events c
                        where c.reason = 'correction' and c.user_id = e.user_id
                          and c.ref_id is not distinct from e.ref_id and c.local_day = e.local_day
                          and c.occurred_at > e.occurred_at)
     group by e.user_id, e.ref_id, e.local_day
  loop
    perform app_private.apply_stat_event(v.user_id, 0, v.lost, 'correction', v.ref_id, v.local_day);
  end loop;
end $$;
