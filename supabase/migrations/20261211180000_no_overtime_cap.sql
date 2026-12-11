-- Overtime XP has no daily cap any more (2026-12-11): every 30 minutes past the
-- day's promise pays overtime_xp_per_block. 48 blocks is a whole game day of 24
-- hours, more than anyone can study, so the cap never bites.

-- Same as 20261207230000, but overtime_block_cap 8 -> 48.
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
    'overtime_block_cap', 48,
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
    'boss_rage_days', 7,
    'reading_block_minutes', 10,
    'reading_xp_per_block', 15,
    'reading_daily_block_cap', 18
  )
$$;
