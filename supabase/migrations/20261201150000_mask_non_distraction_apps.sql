-- Minimal collection: only distraction apps are stored by name. Any other app is
-- stored as '<platform>:other' (e.g. 'win:other'), so the server never learns which
-- non-distraction programs were used. Clients mask too; this is the server-side
-- guarantee for every client and old builds.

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
