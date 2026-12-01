-- Reset rule (docs/GAME_DESIGN.md "리셋"): opening a reset site on the PC wipes
-- everything in progress. Only the goals (and their commitments) and the records
-- (ledger, settlements, activity history) stay. The PC sends the neutral key
-- 'web:reset' (packages/core RESET_APP_KEY); only Windows devices count and no
-- app rule can loosen it. Records and screens only ever say "리셋".

alter table public.stat_events drop constraint stat_events_reason_check;
alter table public.stat_events add constraint stat_events_reason_check check (reason in (
  'day_success', 'day_fail', 'distraction_in_session', 'distraction_before_quota',
  'signal_lost', 'agent_missing', 'death', 'boss_defeated', 'correction', 'reset'));

-- What a reset takes:
--   character  HP 0 -> level 1, XP 0, streak 0, full HP (counted as a fall)
--   collection every collectible deleted
--   today      study credited today -> 0 (the quota starts over, combo gone);
--              an active session ends without credit
--   bosses     every D-Day boss still standing gets its HP back: it counts as
--              summoned today, same plan and deadline
-- A long visit sends a segment every minute, so a second reset within 10
-- minutes of the last one is skipped (nothing left to take).
create function app_private.reset_character(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  s       public.character_state;
  v_today date := app_private.local_day(p_user, now());
  v_max   int := app_private.max_hp(1);
begin
  select * into s from public.character_state where user_id = p_user for update;
  if not found then
    return false;
  end if;
  if exists (select 1 from public.stat_events e
              where e.user_id = p_user and e.reason = 'reset'
                and e.occurred_at > now() - interval '10 minutes') then
    return false;
  end if;

  insert into public.stat_events (user_id, xp_delta, hp_delta, reason, local_day)
  values (p_user, -least(s.xp_total, 2147483647)::int, -greatest(s.hp, 0), 'reset', v_today);

  update public.character_state
     set xp_total = 0, level = 1, max_hp = v_max, hp = v_max,
         streak = 0, deaths = deaths + 1, updated_at = now()
   where user_id = p_user;

  delete from public.user_collectibles where user_id = p_user;

  update public.study_sessions
     set status = 'aborted', ended_at = now(), credited_seconds = 0
   where user_id = p_user and status = 'active';
  update public.study_sessions
     set credited_seconds = 0
   where user_id = p_user and credited_seconds > 0
     and app_private.local_day(p_user, started_at) = v_today;

  update public.goal_bosses
     set started_on = v_today
   where user_id = p_user and defeated_on is null and fled_on is null;
  return true;
end $$;

revoke all on function app_private.reset_character(uuid) from public, anon, authenticated;

-- Same as 20261201150000 plus the reset branch.
create or replace function app_private.record_activity(
  p_user uuid, p_device uuid, p_app_key text, p_started timestamptz, p_ended timestamptz
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_day      date;
  v_category text;
  v_key      text;
  v_minutes  int;
  v_context  text;
  v_damage   int := 0;
  v_id       bigint;
begin
  -- sanity bounds: nothing from the future, nothing older than 24h, max 12h long
  if p_app_key is null or char_length(p_app_key) > 120
     or p_ended <= p_started
     or p_ended > now() + interval '1 minute'
     or p_started < now() - interval '24 hours'
     or p_ended - p_started > interval '12 hours' then
    return 0;
  end if;

  v_day      := app_private.local_day(p_user, p_started);

  -- Reset sites (PC only): the character starts over. No user rule applies.
  if p_app_key = 'web:reset' then
    if not exists (select 1 from public.devices d
                    where d.id = p_device and d.user_id = p_user and d.platform = 'windows') then
      return 0;
    end if;
    insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at)
    values (p_user, p_device, p_app_key, 'neutral', p_started, p_ended)
    on conflict (device_id, app_key, started_at) do nothing
    returning id into v_id;
    if v_id is not null then
      perform app_private.reset_character(p_user);
    end if;
    return 0;
  end if;

  v_category := app_private.classify(p_user, p_app_key, v_day);
  v_key      := case when v_category = 'distraction' then p_app_key
                     else split_part(p_app_key, ':', 1) || ':other' end;

  insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at)
  values (p_user, p_device, v_key, v_category, p_started, p_ended)
  on conflict (device_id, app_key, started_at) do nothing
  returning id into v_id;

  if v_id is null or v_category <> 'distraction' then
    return 0; -- duplicate retry, or not a distraction
  end if;

  v_minutes := ceil(extract(epoch from (p_ended - p_started)) / 60.0)::int;

  if exists (
    select 1 from public.study_sessions s
     where s.user_id = p_user
       and s.started_at < p_ended
       and coalesce(s.ended_at, now()) > p_started
  ) then
    v_context := 'distraction_in_session';
    v_damage  := v_minutes * app_private.b('distraction_damage_per_minute_in_session')::int;
  elsif app_private.quota_open(p_user, v_day) then
    v_context := 'distraction_before_quota';
    v_damage  := v_minutes * app_private.b('distraction_damage_per_minute_before_quota')::int;
  end if;

  v_damage := least(v_damage, app_private.b('distraction_damage_cap_per_event')::int);

  if v_damage > 0 then
    update public.activity_events set hp_charged = v_damage where id = v_id;
    perform app_private.apply_stat_event(p_user, 0, -v_damage, v_context, null, v_day);
  end if;
  return v_damage;
end $$;
