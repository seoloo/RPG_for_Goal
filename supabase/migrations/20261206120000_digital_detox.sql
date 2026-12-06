-- Digital detox (docs/GAME_DESIGN.md "디지털 디톡스").
--
-- A pledge with no goal and no reward: "no distractions for the next N
-- minutes". It cannot be ended or shortened, only extended (stricter, so at
-- once). While it runs:
--   * every distraction costs detox_damage_per_minute HP for the minutes that
--     fall inside the detox, also in free time after today's quota;
--   * the PC blocks distraction windows (get_blocking_state.block);
--   * study videos are plain YouTube (a detox is not study);
--   * a PC agent that was running at (or since) the start must keep running,
--     like in a study session: agent_missing_detox, once per detox.
-- Inside a study session the session rule charges instead, so one distraction
-- is never charged twice. No XP, no study time.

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

alter table public.stat_events drop constraint stat_events_reason_check;
alter table public.stat_events add constraint stat_events_reason_check check (reason in (
  'day_success', 'day_fail', 'distraction_in_session', 'distraction_before_quota',
  'signal_lost', 'agent_missing', 'death', 'boss_defeated', 'correction', 'reset',
  'distraction_in_detox', 'agent_missing_detox'));

create table public.detox_sessions (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references public.profiles (id) on delete cascade,
  started_at              timestamptz not null default now(),
  ends_at                 timestamptz not null,
  -- set once when a PC agent stopped answering during the detox (charged then)
  agent_missing_at        timestamptz,
  agent_missing_device_id uuid references public.devices (id) on delete set null,
  created_at              timestamptz not null default now(),
  check (ends_at > started_at)
);
create index detox_sessions_user_idx on public.detox_sessions (user_id, ends_at desc);

alter table public.detox_sessions enable row level security;
create policy "read own detox sessions" on public.detox_sessions for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.detox_sessions from anon;
revoke insert, update, delete, truncate on public.detox_sessions from authenticated;
grant select on public.detox_sessions to authenticated;

-- The detox that overlaps [p_from, p_to), latest first; null id when none.
create function app_private.detox_overlapping(p_user uuid, p_from timestamptz, p_to timestamptz)
returns public.detox_sessions
language sql stable set search_path = '' as $$
  select x.* from public.detox_sessions x
   where x.user_id = p_user and x.started_at < p_to and x.ends_at > p_from
   order by x.started_at desc
   limit 1
$$;

-- HP this detox has cost so far.
create function app_private.detox_hp_lost(p_detox uuid) returns int
language sql stable set search_path = '' as $$
  select coalesce(-sum(e.hp_delta), 0)::int from public.stat_events e
   where e.ref_id = p_detox and e.reason in ('distraction_in_detox', 'agent_missing_detox')
$$;

create function app_private.detox_json(x public.detox_sessions) returns jsonb
language sql stable set search_path = '' as $$
  select case when x.id is null then null else jsonb_build_object(
    'id', x.id,
    'started_at', x.started_at,
    'ends_at', x.ends_at,
    'hp_lost', app_private.detox_hp_lost(x.id)) end
$$;

create function app_private.check_detox_minutes(p_minutes int) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_minutes is null or p_minutes <= 0
     or p_minutes % app_private.b('detox_step_minutes')::int <> 0
     or p_minutes > app_private.b('detox_max_minutes')::int then
    raise exception 'invalid detox length' using errcode = '22023';
  end if;
end $$;

-- Starts a detox now. Refused while one is running (extend it instead).
create function public.start_detox(p_minutes int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  x      public.detox_sessions;
begin
  perform app_private.check_detox_minutes(p_minutes);
  perform 1 from public.profiles where id = v_user for update; -- one start at a time
  if exists (select 1 from public.detox_sessions d where d.user_id = v_user and d.ends_at > now()) then
    raise exception 'detox already running' using errcode = '55000';
  end if;
  insert into public.detox_sessions (user_id, started_at, ends_at)
  values (v_user, now(), now() + make_interval(mins => p_minutes))
  returning * into x;
  return app_private.detox_json(x);
end $$;

-- Adds minutes to the running detox, up to detox_max_minutes in all.
create function public.extend_detox(p_minutes int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  x      public.detox_sessions;
begin
  perform app_private.check_detox_minutes(p_minutes);
  select * into x from public.detox_sessions d
   where d.user_id = v_user and d.ends_at > now()
   order by d.started_at desc limit 1
   for update;
  if not found then
    raise exception 'no detox running' using errcode = '55000';
  end if;
  if x.ends_at + make_interval(mins => p_minutes) - x.started_at
     > make_interval(mins => app_private.b('detox_max_minutes')::int) then
    raise exception 'detox too long' using errcode = '22023';
  end if;
  update public.detox_sessions set ends_at = ends_at + make_interval(mins => p_minutes)
   where id = x.id
   returning * into x;
  return app_private.detox_json(x);
end $$;

-- The running detox { id, started_at, ends_at, hp_lost }, or null.
create function public.get_detox() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
begin
  return app_private.detox_json(app_private.detox_overlapping(v_user, now(), now() + interval '1 microsecond'));
end $$;

-- p_weeks_ago: 0 = this week (Monday..Sunday game days, as get_weekly_report).
-- { count, minutes, hp_lost } of the detoxes started that week.
create function public.get_detox_week(p_weeks_ago int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_start date;
  v_out   jsonb;
begin
  if p_weeks_ago is null or p_weeks_ago < 0 or p_weeks_ago > 12 then
    raise exception 'invalid week' using errcode = '22023';
  end if;
  v_start := v_today - (extract(isodow from v_today)::int - 1) - 7 * p_weeks_ago;

  select jsonb_build_object(
           'count', count(*)::int,
           'minutes', coalesce(floor(sum(extract(epoch from (least(x.ends_at, now()) - x.started_at))) / 60), 0)::int,
           'hp_lost', coalesce(sum(app_private.detox_hp_lost(x.id)), 0)::int)
    into v_out
    from public.detox_sessions x
   where x.user_id = v_user
     and app_private.local_day(v_user, x.started_at) between v_start and v_start + 6;
  return v_out;
end $$;

revoke all on function public.start_detox(int)    from public, anon;
revoke all on function public.extend_detox(int)   from public, anon;
revoke all on function public.get_detox()         from public, anon;
revoke all on function public.get_detox_week(int) from public, anon;
grant execute on function public.start_detox(int)    to authenticated;
grant execute on function public.extend_detox(int)   to authenticated;
grant execute on function public.get_detox()         to authenticated;
grant execute on function public.get_detox_week(int) to authenticated;

-- Same as 20261202200000, plus the detox: it blocks, carries no study
-- keywords, and tells the PC when it ends.
create or replace function public.get_blocking_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_detox public.detox_sessions := app_private.detox_overlapping(v_user, now(), now() + interval '1 microsecond');
  v_block boolean;
  v_keys  text[];
  v_words text[];
  v_left  int;
begin
  v_block := exists (select 1 from public.study_sessions s
                      where s.user_id = v_user and s.status = 'active')
             or v_detox.id is not null
             or (app_private.hard_mode_on(v_user, v_today) and app_private.quota_open(v_user, v_today));

  select coalesce(array_agg(k.app_key order by k.app_key), '{}') into v_keys
    from (select d.app_key from public.default_app_rules d
          union
          select r.app_key from public.app_rules r where r.user_id = v_user) k
   where app_private.classify(v_user, k.app_key, v_today) = 'distraction';

  v_left := greatest(0, app_private.b('study_video_daily_cap_minutes')::int * 60
                        - app_private.study_video_seconds(v_user, v_today));
  v_words := case when v_left > 0 and v_detox.id is null
                  then app_private.study_keywords_on(v_user, v_today) else '{}' end;

  return jsonb_build_object('block', v_block, 'distraction_keys', to_jsonb(v_keys),
                            'study_keywords', to_jsonb(v_words), 'study_video_left_minutes', v_left / 60,
                            'detox_ends_at', v_detox.ends_at);
end $$;

-- Same as 20261202200000, plus the detox.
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

  v_minutes := ceil(extract(epoch from (p_ended - p_started)) / 60.0)::int;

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
    v_damage  := ceil(extract(epoch from (least(p_ended, v_detox.ends_at)
                                          - greatest(p_started, v_detox.started_at))) / 60.0)::int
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

-- Same as 20261130120000, plus step 2b for the detox.
create or replace function app_private.run_maintenance() returns void
language plpgsql security definer set search_path = '' as $$
declare
  s record;
  d record;
begin
  -- 1. sessions whose heartbeats stopped are aborted (the gap is penalized)
  for s in
    select id from public.study_sessions
     where status = 'active'
       and last_heartbeat_at < now() - make_interval(secs => app_private.b('stale_session_after_seconds')::int)
  loop
    perform app_private.credit_session(s.id, 'aborted');
  end loop;

  -- 2. a desktop agent that was running during a session must keep running,
  --    unless it reported a graceful OS shutdown. Charged once per session.
  for d in
    select distinct on (ss.id) ss.id as session_id, dv.id as device_id, ss.user_id, ss.started_at
      from public.study_sessions ss
      join public.devices dv on dv.user_id = ss.user_id
     where ss.status = 'active'
       and dv.platform in ('windows', 'macos')
       and dv.revoked_at is null
       and dv.went_offline_at is null
       and app_private.agent_seen_since(dv, ss.started_at)
       and coalesce(dv.last_seen_at, dv.created_at)
           < now() - make_interval(secs => app_private.b('agent_missing_after_seconds')::int)
       and not exists (select 1 from public.device_presence_violations v where v.session_id = ss.id)
     order by ss.id, dv.id
  loop
    insert into public.device_presence_violations (session_id, device_id)
    values (d.session_id, d.device_id)
    on conflict do nothing;
    if found then
      perform app_private.apply_stat_event(
        d.user_id, 0, -app_private.b('agent_missing_damage')::int, 'agent_missing',
        d.session_id, app_private.local_day(d.user_id, d.started_at));
    end if;
  end loop;

  -- 2b. the same during a detox: an agent running at (or since) the start must
  --     answer until the end. Once per detox, and not again for an agent the
  --     study-session check above already charged during this detox.
  for d in
    select distinct on (x.id) x.id as detox_id, dv.id as device_id, x.user_id
      from public.detox_sessions x
      join public.devices dv on dv.user_id = x.user_id
     where x.agent_missing_at is null
       and x.started_at <= now()
       and x.ends_at > now() - interval '1 hour'
       and dv.platform in ('windows', 'macos')
       and dv.revoked_at is null
       and dv.went_offline_at is null
       and app_private.agent_seen_since(dv, x.started_at)
       and coalesce(dv.last_seen_at, dv.created_at)
           < least(now(), x.ends_at) - make_interval(secs => app_private.b('agent_missing_after_seconds')::int)
       and not exists (select 1 from public.device_presence_violations v
                        where v.device_id = dv.id and v.created_at >= x.started_at)
     order by x.id, dv.id
  loop
    update public.detox_sessions
       set agent_missing_at = now(), agent_missing_device_id = d.device_id
     where id = d.detox_id and agent_missing_at is null;
    if found then
      perform app_private.apply_stat_event(
        d.user_id, 0, -app_private.b('agent_missing_damage')::int, 'agent_missing_detox',
        d.detox_id, app_private.local_day(d.user_id, now()));
    end if;
  end loop;

  -- 3. settle finished days
  perform app_private.settle_due_days();
end $$;

-- Same as 20261201150100, plus the two detox reasons.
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
                         'minutes', ceil(extract(epoch from (a.ended_at - a.started_at)) / 60.0)::int,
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

revoke all on all functions in schema app_private from public, anon, authenticated;
