-- Reading mode (docs/GAME_DESIGN.md "독서 모드"): a goal-free timer that pays
-- XP for time read. Unlike a study session it has no promise and no quota:
-- credited reading time piles up from 0, and every full reading_block_minutes
-- pays reading_xp_per_block at once, up to reading_daily_block_cap blocks per
-- game day. Credit works like a study session (heartbeats, a gap over
-- heartbeat_max_gap_seconds is not credited, the app must stay on screen), and
-- a distraction during it costs HP like one during a study session. Reading and
-- studying never run at the same time.

-- Same as 20261207210000, plus the reading numbers.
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
    'boss_rage_days', 7,
    'reading_block_minutes', 10,
    'reading_xp_per_block', 15,
    'reading_daily_block_cap', 18
  )
$$;

alter table public.stat_events drop constraint stat_events_reason_check;
alter table public.stat_events add constraint stat_events_reason_check check (reason in (
  'day_success', 'day_fail', 'distraction_in_session', 'distraction_before_quota',
  'signal_lost', 'agent_missing', 'death', 'boss_defeated', 'correction', 'reset',
  'distraction_in_detox', 'agent_missing_detox', 'reading'));

create table public.reading_sessions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  device_id         uuid references public.devices (id) on delete set null,
  started_at        timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  ended_at          timestamptz,
  credited_seconds  int not null default 0 check (credited_seconds >= 0),
  -- full blocks already counted (paid, or past the day's cap)
  blocks_counted    int not null default 0 check (blocks_counted >= 0),
  status            text not null default 'active' check (status in ('active', 'completed'))
);
create unique index reading_sessions_one_active_per_user on public.reading_sessions (user_id) where status = 'active';
create index reading_sessions_user_idx on public.reading_sessions (user_id, started_at desc);

alter table public.reading_sessions enable row level security;
create policy "read own reading sessions" on public.reading_sessions for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.reading_sessions from anon;
revoke insert, update, delete, truncate on public.reading_sessions from authenticated;
grant select on public.reading_sessions to authenticated;

-- Reading blocks paid on a game day (one 'reading' stat event per block).
create function app_private.reading_blocks_on(p_user uuid, p_day date) returns int
language sql stable set search_path = '' as $$
  select count(*)::int from public.stat_events e
   where e.user_id = p_user and e.reason = 'reading' and e.local_day = p_day
$$;
revoke all on function app_private.reading_blocks_on(uuid, date) from public, anon, authenticated;

-- Credits a reading session like a study session's heartbeat and pays every
-- new full block (within today's cap). p_close ends it.
create function app_private.credit_reading(p_session uuid, p_close boolean default false)
returns public.reading_sessions
language plpgsql security definer set search_path = '' as $$
declare
  r       public.reading_sessions;
  gap     numeric;
  max_len int := app_private.b('max_session_seconds')::int;
  block   int := app_private.b('reading_block_minutes')::int * 60;
  v_day   date;
  v_paid  int;
  v_new   int;
begin
  select * into r from public.reading_sessions where id = p_session and status = 'active' for update;
  if not found then
    raise exception 'reading not active' using errcode = 'P0002';
  end if;

  gap := extract(epoch from (now() - r.last_heartbeat_at));
  if gap <= app_private.b('heartbeat_max_gap_seconds') then
    r.credited_seconds := r.credited_seconds + least(gap::int, greatest(0, max_len - r.credited_seconds));
  end if;
  r.last_heartbeat_at := now();

  v_new := r.credited_seconds / block - r.blocks_counted;
  if v_new > 0 then
    v_day  := app_private.local_day(r.user_id, now());
    v_paid := app_private.reading_blocks_on(r.user_id, v_day);
    for i in 1 .. least(v_new, greatest(0, app_private.b('reading_daily_block_cap')::int - v_paid)) loop
      perform app_private.apply_stat_event(
        r.user_id, app_private.b('reading_xp_per_block')::int, 0, 'reading', r.id, v_day);
    end loop;
    r.blocks_counted := r.blocks_counted + v_new;
  end if;

  if p_close or r.credited_seconds >= max_len then
    r.status   := 'completed';
    r.ended_at := now();
  end if;

  update public.reading_sessions
     set credited_seconds = r.credited_seconds, last_heartbeat_at = r.last_heartbeat_at,
         blocks_counted = r.blocks_counted, status = r.status, ended_at = r.ended_at
   where id = r.id;
  return r;
end $$;
revoke all on function app_private.credit_reading(uuid, boolean) from public, anon, authenticated;

-- A reading left without heartbeats (app closed) ends where its credit ended.
create function app_private.close_stale_reading(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.reading_sessions
     set status = 'completed', ended_at = last_heartbeat_at
   where user_id = p_user and status = 'active'
     and last_heartbeat_at < now() - make_interval(secs => app_private.b('stale_session_after_seconds'))
$$;
revoke all on function app_private.close_stale_reading(uuid) from public, anon, authenticated;

create function app_private.reading_json(p_user uuid, r public.reading_sessions) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'session', case when r.id is null or r.status <> 'active' then null else jsonb_build_object(
      'id', r.id, 'started_at', r.started_at, 'credited_seconds', r.credited_seconds) end,
    'today_blocks', app_private.reading_blocks_on(p_user, app_private.local_day(p_user, now())),
    'today_seconds', coalesce((
      select sum(x.credited_seconds) from public.reading_sessions x
       where x.user_id = p_user
         and app_private.local_day(p_user, x.started_at) = app_private.local_day(p_user, now())), 0))
$$;
revoke all on function app_private.reading_json(uuid, public.reading_sessions) from public, anon, authenticated;

-- The running reading (if any) and today's reading so far.
create function public.get_reading() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  r      public.reading_sessions;
begin
  perform app_private.close_stale_reading(v_user);
  select * into r from public.reading_sessions where user_id = v_user and status = 'active';
  return app_private.reading_json(v_user, r);
end $$;

-- Starts reading now. Refused while studying or already reading.
create function public.start_reading(p_device uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  r      public.reading_sessions;
begin
  perform app_private.owned_device(v_user, p_device);
  perform 1 from public.profiles where id = v_user for update; -- one start at a time
  perform app_private.close_stale_reading(v_user);
  if exists (select 1 from public.study_sessions s where s.user_id = v_user and s.status = 'active') then
    raise exception 'study in progress' using errcode = '55000';
  end if;
  if exists (select 1 from public.reading_sessions x where x.user_id = v_user and x.status = 'active') then
    raise exception 'already reading' using errcode = '55000';
  end if;
  insert into public.reading_sessions (user_id, device_id) values (v_user, p_device) returning * into r;
  return app_private.reading_json(v_user, r);
end $$;

create function public.reading_heartbeat(p_session uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  r      public.reading_sessions;
begin
  if not exists (select 1 from public.reading_sessions where id = p_session and user_id = v_user) then
    raise exception 'unknown reading' using errcode = '42501';
  end if;
  r := app_private.credit_reading(p_session);
  return app_private.reading_json(v_user, r);
end $$;

create function public.end_reading(p_session uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  r      public.reading_sessions;
begin
  if not exists (select 1 from public.reading_sessions where id = p_session and user_id = v_user) then
    raise exception 'unknown reading' using errcode = '42501';
  end if;
  r := app_private.credit_reading(p_session, true);
  return app_private.reading_json(v_user, r);
end $$;

revoke all on function public.get_reading() from public, anon;
revoke all on function public.start_reading(uuid) from public, anon;
revoke all on function public.reading_heartbeat(uuid) from public, anon;
revoke all on function public.end_reading(uuid) from public, anon;
grant execute on function public.get_reading() to authenticated;
grant execute on function public.start_reading(uuid) to authenticated;
grant execute on function public.reading_heartbeat(uuid) to authenticated;
grant execute on function public.end_reading(uuid) to authenticated;

-- Same as 20261202150000, refused while reading.
create or replace function public.start_session(p_goal uuid, p_device uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date;
  v_id    uuid;
begin
  perform app_private.owned_device(v_user, p_device);
  perform 1 from public.profiles where id = v_user for update; -- one start at a time
  perform app_private.close_stale_reading(v_user);
  if exists (select 1 from public.reading_sessions r where r.user_id = v_user and r.status = 'active') then
    raise exception 'reading in progress' using errcode = '55000';
  end if;
  v_today := app_private.local_day(v_user, now());
  if not exists (select 1 from public.goals
                  where id = p_goal and user_id = v_user
                    and (closed_from is null or v_today < closed_from)) then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  insert into public.study_sessions (user_id, goal_id, device_id)
  values (v_user, p_goal, p_device)
  returning id into v_id; -- unique index rejects a second active session
  return v_id;
end $$;

-- Same as 20261206150000: a distraction while reading costs HP like one while studying.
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
  ) or exists (
    select 1 from public.reading_sessions r
     where r.user_id = p_user
       and r.started_at < p_ended
       and coalesce(r.ended_at, now()) > p_started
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
