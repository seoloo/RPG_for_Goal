-- One-time refund for detox 9204c701 (2026-12-06 15:51-16:51 KST).
--
-- The PC agent minimized a YouTube window at the start of the detox. With no
-- other window on screen, Windows kept reporting the minimized window as the
-- foreground one, so the whole hour was recorded as YouTube while the player was
-- away (fixed in the agent: a minimized window is not in front). Each ~61s
-- segment was also rounded up to two minutes (fixed in 20261206150000).
--
-- Charged: -240 HP in 61 events, three deaths (-1,278 XP, Lv.5 -> Lv.4).
-- Fair: only the first minute, when the window really was in front: -2 HP.
-- So the player gets back 238 HP worth of charges and the three deaths:
--   * +1,278 XP (the death losses), level and max HP follow the XP;
--   * HP +59: from 40 (after the last revive) to 99 = 101 before the detox - 2;
--   * deaths -3.
-- Written as a 'correction' event on the detox, like 20261130120000. Runs once;
-- does nothing on a database without that detox (tests, other projects).

-- A correction on a detox now counts against what it cost.
create or replace function app_private.detox_hp_lost(p_detox uuid) returns int
language sql stable set search_path = '' as $$
  select greatest(0, coalesce(-sum(e.hp_delta), 0))::int from public.stat_events e
   where e.ref_id = p_detox and e.reason in ('distraction_in_detox', 'agent_missing_detox', 'correction')
$$;

do $$
declare
  v_detox constant uuid := '9204c701-c2a5-47a2-8770-10c794fc18fa';
  v_user  uuid;
  v_xp    bigint;
  v_level int;
  v_max   int;
begin
  select user_id into v_user from public.detox_sessions where id = v_detox;
  if v_user is null
     or exists (select 1 from public.stat_events where ref_id = v_detox and reason = 'correction') then
    return;
  end if;

  insert into public.stat_events (user_id, xp_delta, hp_delta, reason, ref_id, local_day)
  values (v_user, 1278, 238, 'correction', v_detox, app_private.local_day(v_user, now()));

  select xp_total + 1278 into v_xp from public.character_state where user_id = v_user;
  v_level := app_private.level_for_xp(v_xp);
  v_max   := app_private.max_hp(v_level);
  update public.character_state
     set xp_total   = v_xp,
         level      = v_level,
         max_hp     = v_max,
         hp         = least(v_max, hp + 59),
         deaths     = greatest(0, deaths - 3),
         updated_at = now()
   where user_id = v_user;
end $$;
