-- Hard mode (docs/GAME_DESIGN.md ch.3).
--
-- Before: outside a study session a distraction still cost HP and was blocked on
-- the PC whenever today's quota was open, so a PC merely left on with the agent
-- running punished the player who had not started studying yet.
-- Now that only happens in hard mode, which the player turns on. Normal mode
-- blocks and charges only during a study session.
--
-- Turning hard mode on is harder, so it applies today; turning it off applies
-- from the next game day (same one-switch shape as day_reset_hour).

alter table public.profiles
  add column hard_mode            boolean not null default false,
  add column prev_hard_mode       boolean not null default false,
  add column hard_mode_changed_on date;

create function app_private.hard_mode_on(p_user uuid, p_day date) returns boolean
language sql stable set search_path = '' as $$
  select case when p.hard_mode_changed_on is null or p_day >= p.hard_mode_changed_on
              then p.hard_mode else p.prev_hard_mode end
    from public.profiles p where p.id = p_user
$$;
revoke all on function app_private.hard_mode_on(uuid, date) from public, anon, authenticated;

-- Returns the game day from which the new setting applies.
create function public.set_hard_mode(p_on boolean) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_now   boolean := app_private.hard_mode_on(v_user, v_today);
  v_from  date := case when p_on then v_today else v_today + 1 end;
begin
  if p_on is null then
    raise exception 'invalid setting' using errcode = '22023';
  end if;
  update public.profiles
     set prev_hard_mode = v_now, hard_mode = p_on, hard_mode_changed_on = v_from
   where id = v_user;
  return v_from;
end $$;
revoke all on function public.set_hard_mode(boolean) from public, anon;
grant execute on function public.set_hard_mode(boolean) to authenticated;

-- { hard_mode_today, hard_mode, applies_from }
create function public.get_hard_mode() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  p       public.profiles;
begin
  select * into p from public.profiles where id = v_user;
  return jsonb_build_object(
    'hard_mode_today', app_private.hard_mode_on(v_user, v_today),
    'hard_mode', p.hard_mode,
    'applies_from', p.hard_mode_changed_on);
end $$;
revoke all on function public.get_hard_mode() from public, anon;
grant execute on function public.get_hard_mode() to authenticated;

-- Same as 20261201120000, but outside a session only hard mode blocks.
create or replace function public.get_blocking_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_block boolean;
  v_keys  text[];
begin
  v_block := exists (select 1 from public.study_sessions s
                      where s.user_id = v_user and s.status = 'active')
             or (app_private.hard_mode_on(v_user, v_today) and app_private.quota_open(v_user, v_today));

  select coalesce(array_agg(k.app_key order by k.app_key), '{}') into v_keys
    from (select d.app_key from public.default_app_rules d
          union
          select r.app_key from public.app_rules r where r.user_id = v_user) k
   where app_private.classify(v_user, k.app_key, v_today) = 'distraction';

  return jsonb_build_object('block', v_block, 'distraction_keys', to_jsonb(v_keys));
end $$;

-- Same as 20261202120000: outside a session only hard mode charges.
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
  elsif app_private.hard_mode_on(p_user, v_day) and app_private.quota_open(p_user, v_day) then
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
