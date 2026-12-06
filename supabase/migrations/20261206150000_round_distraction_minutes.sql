-- Distraction minutes are rounded, not rounded up (docs/GAME_DESIGN.md "딴짓 피해").
--
-- The PC agent reports a long stretch in segments of about 60 seconds, and a
-- segment is usually a little longer than that (60.4s, 61s). Rounding each one
-- up charged two minutes for every minute: -4 HP a minute in a detox instead of
-- -2, and double in a study session too. Now a segment costs its length rounded
-- to the nearest minute, and at least one minute so a short peek still costs.

create function app_private.charged_minutes(p_length interval) returns int
language sql immutable set search_path = '' as $$
  select case when p_length <= interval '0' then 0
              else greatest(1, round(extract(epoch from p_length) / 60.0)::int) end
$$;
revoke all on function app_private.charged_minutes(interval) from public, anon, authenticated;

-- Same as 20261206120000, with charged_minutes() instead of ceil().
create or replace function app_private.record_activity(
  p_user uuid, p_device uuid, p_app_key text, p_started timestamptz, p_ended timestamptz
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_day      date;
  v_category text;
  v_key      text;
  v_app      text;
  v_minutes  int;
  v_context  text;
  v_ref      uuid;
  v_damage   int := 0;
  v_id       bigint;
  v_detox    public.detox_sessions;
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

  v_detox := app_private.detox_overlapping(p_user, p_started, p_ended);

  -- A study video only counts as one while the player has keywords in force,
  -- today's cap is not used up and no detox runs; otherwise it is plain YouTube.
  v_app := p_app_key;
  if v_app = 'web:youtube-study'
     and (v_detox.id is not null
          or cardinality(app_private.study_keywords_on(p_user, v_day)) = 0
          or app_private.study_video_seconds(p_user, v_day)
             >= app_private.b('study_video_daily_cap_minutes')::int * 60) then
    v_app := 'web:youtube';
  end if;

  v_category := app_private.classify(p_user, v_app, v_day);
  -- The study-video key names no site or title, and the cap counts it: kept as is.
  v_key      := case when v_category = 'distraction' or v_app = 'web:youtube-study' then v_app
                     else split_part(v_app, ':', 1) || ':other' end;

  insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at)
  values (p_user, p_device, v_key, v_category, p_started, p_ended)
  on conflict (device_id, app_key, started_at) do nothing
  returning id into v_id;

  if v_id is null or v_category <> 'distraction' then
    return 0; -- duplicate retry, or not a distraction
  end if;

  v_minutes := app_private.charged_minutes(p_ended - p_started);

  if exists (
    select 1 from public.study_sessions s
     where s.user_id = p_user
       and s.started_at < p_ended
       and coalesce(s.ended_at, now()) > p_started
  ) then
    v_context := 'distraction_in_session';
    v_damage  := v_minutes * app_private.b('distraction_damage_per_minute_in_session')::int;
  elsif v_detox.id is not null then
    -- only the minutes inside the detox
    v_context := 'distraction_in_detox';
    v_ref     := v_detox.id;
    v_damage  := app_private.charged_minutes(least(p_ended, v_detox.ends_at)
                                             - greatest(p_started, v_detox.started_at))
                 * app_private.b('detox_damage_per_minute')::int;
  elsif app_private.hard_mode_on(p_user, v_day) and app_private.quota_open(p_user, v_day) then
    v_context := 'distraction_before_quota';
    v_damage  := v_minutes * app_private.b('distraction_damage_per_minute_before_quota')::int;
  end if;

  v_damage := least(v_damage, app_private.b('distraction_damage_cap_per_event')::int);

  if v_damage > 0 then
    update public.activity_events set hp_charged = v_damage where id = v_id;
    perform app_private.apply_stat_event(p_user, 0, -v_damage, v_context, v_ref, v_day);
  end if;
  return v_damage;
end $$;

-- Same as 20261206120000: the history shows the minutes that were charged.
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
