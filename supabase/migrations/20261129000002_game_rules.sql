-- =============================================================================
-- Game rules. This file is the source of truth for every XP/HP change.
-- packages/core/src/balance.ts mirrors app_private.balance() for UI previews.
--
-- Conventions:
--   * app_private.*  internal, never exposed, never granted to clients.
--   * public.*       RPCs callable by `authenticated`. Each one:
--       - is SECURITY DEFINER with `set search_path = ''`
--       - derives the user from auth.uid(), never from an argument
--       - validates ownership of every id it receives
-- =============================================================================

-- -----------------------------------------------------------------------------
-- balance (mirror of packages/core/src/balance.ts)
-- -----------------------------------------------------------------------------
create function app_private.balance() returns jsonb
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
    'revive_hp_ratio', 0.5
  )
$$;

create function app_private.b(p_key text) returns numeric
language sql immutable set search_path = '' as $$
  select (app_private.balance() ->> p_key)::numeric
$$;

-- -----------------------------------------------------------------------------
-- helpers
-- -----------------------------------------------------------------------------
create function app_private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  return v;
end $$;

-- Game day of a moment for a user (day starts at day_reset_hour local time).
create function app_private.local_day(p_user uuid, p_at timestamptz) returns date
language sql stable set search_path = '' as $$
  select ((p_at at time zone p.timezone) - make_interval(hours => p.day_reset_hour))::date
  from public.profiles p
  where p.id = p_user
$$;

create function app_private.level_for_xp(p_xp bigint) returns int
language plpgsql immutable set search_path = '' as $$
declare
  lvl  int := 1;
  need bigint := 0;
  max_level int := app_private.b('max_level')::int;
begin
  loop
    need := need + floor(app_private.b('level_curve_base')
                 * power(lvl::double precision, app_private.b('level_curve_exponent')::double precision))::bigint;
    exit when p_xp < need or lvl >= max_level;
    lvl := lvl + 1;
  end loop;
  return lvl;
end $$;

create function app_private.max_hp(p_level int) returns int
language sql immutable set search_path = '' as $$
  select (app_private.b('base_max_hp') + app_private.b('max_hp_per_level') * (p_level - 1))::int
$$;

create function app_private.owned_device(p_user uuid, p_device uuid) returns public.devices
language plpgsql stable set search_path = '' as $$
declare d public.devices;
begin
  select * into d from public.devices
   where id = p_device and user_id = p_user and revoked_at is null;
  if not found then
    raise exception 'unknown or revoked device' using errcode = '42501';
  end if;
  return d;
end $$;

-- Latest commitment effective on a given day, or null.
create function app_private.target_minutes_for(p_goal uuid, p_day date) returns int
language sql stable set search_path = '' as $$
  select c.target_minutes
    from public.daily_commitments c
   where c.goal_id = p_goal and c.effective_from <= p_day
   order by c.effective_from desc
   limit 1
$$;

-- Minutes credited to a goal on a game day (sessions attributed to their start day).
create function app_private.studied_minutes_for(p_user uuid, p_goal uuid, p_day date) returns int
language sql stable set search_path = '' as $$
  select coalesce(sum(s.credited_seconds), 0)::int / 60
    from public.study_sessions s
   where s.user_id = p_user
     and s.goal_id = p_goal
     and app_private.local_day(p_user, s.started_at) = p_day
$$;

-- True while at least one goal settled on that day has not reached its target.
create function app_private.quota_open(p_user uuid, p_day date) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
      from public.goals g
     where g.user_id = p_user
       and (g.closed_from is null or p_day < g.closed_from)
       and app_private.target_minutes_for(g.id, p_day) is not null
       and app_private.studied_minutes_for(p_user, g.id, p_day) < app_private.target_minutes_for(g.id, p_day)
  )
$$;

-- Server-side classification: user override effective that day > default > neutral.
create function app_private.classify(p_user uuid, p_app_key text, p_day date) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select r.category from public.app_rules r
      where r.user_id = p_user and r.app_key = p_app_key and r.effective_from <= p_day
      order by r.effective_from desc limit 1),
    (select d.category from public.default_app_rules d where d.app_key = p_app_key),
    'neutral'
  )
$$;

-- -----------------------------------------------------------------------------
-- the ONLY function that changes character_state
-- -----------------------------------------------------------------------------
create function app_private.apply_stat_event(
  p_user   uuid,
  p_xp     int,
  p_hp     int,
  p_reason text,
  p_ref    uuid default null,
  p_day    date default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s         public.character_state;
  new_xp    bigint;
  new_level int;
  new_max   int;
  new_hp    int;
  lost      bigint;
begin
  if p_xp = 0 and p_hp = 0 then
    return;
  end if;

  select * into s from public.character_state where user_id = p_user for update;
  if not found then
    raise exception 'character missing for %', p_user;
  end if;

  insert into public.stat_events (user_id, xp_delta, hp_delta, reason, ref_id, local_day)
  values (p_user, p_xp, p_hp, p_reason, p_ref, p_day);

  new_xp    := greatest(0, s.xp_total + p_xp);
  new_level := app_private.level_for_xp(new_xp);
  new_max   := app_private.max_hp(new_level);
  new_hp    := least(new_max, s.hp + p_hp);

  if new_hp <= 0 then
    -- Death: lose part of ALL accumulated XP (can drop levels), lose the streak,
    -- revive at half HP. Collection is kept.
    lost      := floor(new_xp * app_private.b('death_xp_loss_ratio'))::bigint;
    new_xp    := new_xp - lost;
    new_level := app_private.level_for_xp(new_xp);
    new_max   := app_private.max_hp(new_level);
    new_hp    := ceil(new_max * app_private.b('revive_hp_ratio'))::int;

    insert into public.stat_events (user_id, xp_delta, hp_delta, reason, ref_id, local_day)
    values (p_user, -lost::int, 0, 'death', p_ref, p_day);

    update public.character_state
       set xp_total = new_xp, level = new_level, max_hp = new_max, hp = new_hp,
           streak = 0, deaths = deaths + 1, updated_at = now()
     where user_id = p_user;
  else
    update public.character_state
       set xp_total = new_xp, level = new_level, max_hp = new_max, hp = new_hp, updated_at = now()
     where user_id = p_user;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- activity (distraction) recording, shared by report_activity and ingest
-- -----------------------------------------------------------------------------
create function app_private.record_activity(
  p_user uuid, p_device uuid, p_app_key text, p_started timestamptz, p_ended timestamptz
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_day      date;
  v_category text;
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

  insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at)
  values (p_user, p_device, p_app_key, v_category, p_started, p_ended)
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

-- -----------------------------------------------------------------------------
-- session crediting (shared by heartbeat / end / maintenance)
-- -----------------------------------------------------------------------------
create function app_private.credit_session(p_session uuid, p_close_status text default null)
returns public.study_sessions
language plpgsql security definer set search_path = '' as $$
declare
  s        public.study_sessions;
  gap      numeric;
  credit   int;
  max_len  int := app_private.b('max_session_seconds')::int;
  damage   int;
begin
  select * into s from public.study_sessions where id = p_session and status = 'active' for update;
  if not found then
    raise exception 'session not active' using errcode = 'P0002';
  end if;

  gap := extract(epoch from (now() - s.last_heartbeat_at));

  if gap <= app_private.b('heartbeat_max_gap_seconds') then
    credit := least(gap::int, greatest(0, max_len - s.credited_seconds));
    s.credited_seconds := s.credited_seconds + credit;
  else
    -- Heartbeats stopped: the gap is not credited and costs HP.
    damage := least(
      floor(gap / 60.0)::int * app_private.b('signal_lost_damage_per_minute')::int,
      app_private.b('signal_lost_damage_cap')::int
    );
    perform app_private.apply_stat_event(
      s.user_id, 0, -damage, 'signal_lost', s.id, app_private.local_day(s.user_id, s.started_at));
  end if;

  s.last_heartbeat_at := now();

  if p_close_status is not null then
    s.status   := p_close_status;
    s.ended_at := now();
  elsif s.credited_seconds >= max_len then
    s.status   := 'completed';
    s.ended_at := now();
  end if;

  update public.study_sessions
     set credited_seconds = s.credited_seconds, last_heartbeat_at = s.last_heartbeat_at,
         status = s.status, ended_at = s.ended_at
   where id = s.id;
  return s;
end $$;

-- -----------------------------------------------------------------------------
-- settlement
-- -----------------------------------------------------------------------------
create function app_private.roll_collectible(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id text;
begin
  select id into v_id from public.collectible_defs
   order by -ln(1.0 - random()) / weight
   limit 1;
  if v_id is not null then
    insert into public.user_collectibles (user_id, collectible_id) values (p_user, v_id)
    on conflict (user_id, collectible_id) do update set count = public.user_collectibles.count + 1;
  end if;
  return v_id;
end $$;

-- Mirrors packages/core settleGoalDay. Returns success.
create function app_private.settle_goal_day(p_user uuid, p_goal uuid, p_day date, p_streak int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_target   int := app_private.target_minutes_for(p_goal, p_day);
  v_studied  int;
  v_blocks   int;
  v_missed   int;
  v_overtime int;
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
    v_xp := round(
              app_private.b('base_xp_per_block') * v_blocks
              * (1 + app_private.b('tier_bonus_per_extra_block') * (v_blocks - 1))
              * (1 + least(p_streak * app_private.b('streak_bonus_per_day'), app_private.b('streak_bonus_cap')))
            )::int
            + v_overtime * app_private.b('overtime_xp_per_block')::int;
    v_hp := app_private.b('success_hp_regen')::int;
  else
    v_missed := ceil((v_target - v_studied)::numeric / bm)::int;
    v_hp := -(app_private.b('fail_base_damage')::int + app_private.b('fail_damage_per_missed_block')::int * v_missed);
  end if;

  insert into public.day_settlements
    (goal_id, local_day, user_id, target_minutes, studied_minutes, success, xp_delta, hp_delta)
  values (p_goal, p_day, p_user, v_target, v_studied, v_success, v_xp, v_hp)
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

-- Settles every finished game day (last 7) for every user. Idempotent.
create function app_private.settle_due_days() returns void
language plpgsql security definer set search_path = '' as $$
declare
  u        record;
  g        record;
  d        date;
  v_today  date;
  v_streak int;
  v_any    boolean;
  v_all_ok boolean;
  v_res    boolean;
begin
  for u in select p.id, p.created_at from public.profiles p loop
    v_today := app_private.local_day(u.id, now());

    for d in
      select gs::date
        from generate_series(
               greatest(v_today - 7, app_private.local_day(u.id, u.created_at))::timestamp,
               (v_today - 1)::timestamp,
               interval '1 day') gs
    loop
      -- a session that started on day d and is still running is settled later
      continue when exists (
        select 1 from public.study_sessions s
         where s.user_id = u.id and s.status = 'active'
           and app_private.local_day(u.id, s.started_at) = d);

      select c.streak into v_streak from public.character_state c where c.user_id = u.id;
      v_any := false;
      v_all_ok := true;

      for g in
        select id from public.goals
         where user_id = u.id and (closed_from is null or d < closed_from)
      loop
        v_res := app_private.settle_goal_day(u.id, g.id, d, v_streak);
        if v_res is not null then
          v_any := true;
          v_all_ok := v_all_ok and v_res;
        end if;
      end loop;

      if v_any then
        update public.character_state
           set streak = case when v_all_ok then streak + 1 else 0 end
         where user_id = u.id;
      end if;
    end loop;
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- maintenance: stale sessions, missing desktop agents, settlement
-- -----------------------------------------------------------------------------
create function app_private.run_maintenance() returns void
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

  -- 2. during a session every registered desktop agent must be alive, unless it
  --    reported a graceful OS shutdown. Killing the agent costs HP once per session.
  for d in
    select ss.id as session_id, dv.id as device_id, ss.user_id, ss.started_at
      from public.study_sessions ss
      join public.devices dv on dv.user_id = ss.user_id
     where ss.status = 'active'
       and dv.platform in ('windows', 'macos')
       and dv.revoked_at is null
       and dv.went_offline_at is null
       and coalesce(dv.last_seen_at, dv.created_at)
           < now() - make_interval(secs => app_private.b('agent_missing_after_seconds')::int)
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

  -- 3. settle finished days
  perform app_private.settle_due_days();
end $$;

-- =============================================================================
-- Public RPCs (the whole client-facing write API)
-- =============================================================================

create function public.init_profile(p_timezone text, p_display_name text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  perform now() at time zone p_timezone; -- raises on an invalid zone
  update public.profiles
     set timezone = p_timezone, timezone_locked = true,
         display_name = coalesce(p_display_name, display_name)
   where id = v_user and timezone_locked = false;
  if not found then
    raise exception 'timezone already locked' using errcode = '42501';
  end if;
end $$;

create function public.register_device(p_platform text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); v_id uuid;
begin
  if (select count(*) from public.devices where user_id = v_user and revoked_at is null) >= 10 then
    raise exception 'too many devices' using errcode = '54000';
  end if;
  insert into public.devices (user_id, platform, name, last_seen_at)
  values (v_user, p_platform, p_name, now())
  returning id into v_id;
  return v_id;
end $$;

-- Returns a fresh plain token ONCE (for the iOS Shortcuts webhook). Only its hash is stored.
create function public.issue_ingest_token(p_device uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); v_token text;
begin
  perform app_private.owned_device(v_user, p_device);
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  update public.devices
     set ingest_token_hash = encode(sha256(convert_to(v_token, 'UTF8')), 'hex')
   where id = p_device;
  return v_token;
end $$;

create function public.revoke_device(p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  update public.devices set revoked_at = now(), ingest_token_hash = null
   where id = p_device and user_id = v_user;
end $$;

-- Desktop agents call this every minute. p_os_shutdown = true only from the
-- OS session-end handler; the app itself offers no "quit" button.
create function public.device_ping(p_device uuid, p_os_shutdown boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  perform app_private.owned_device(v_user, p_device);
  update public.devices
     set last_seen_at = now(),
         went_offline_at = case when p_os_shutdown then now() else null end
   where id = p_device;
end $$;

-- Target changes never touch today: they apply from the next game day.
-- The very first commitment of a goal may start today.
create function public.set_daily_commitment(p_goal uuid, p_target_minutes int) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date;
  v_from  date;
begin
  if not exists (select 1 from public.goals where id = p_goal and user_id = v_user and status = 'active') then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  v_today := app_private.local_day(v_user, now());
  v_from := case
    when exists (select 1 from public.daily_commitments where goal_id = p_goal) then v_today + 1
    else v_today
  end;
  insert into public.daily_commitments (user_id, goal_id, effective_from, target_minutes)
  values (v_user, p_goal, v_from, p_target_minutes)
  on conflict (goal_id, effective_from) do update set target_minutes = excluded.target_minutes;
  return v_from;
end $$;

-- Tightening (-> distraction) applies immediately, loosening only from tomorrow.
create function public.set_app_rule(p_app_key text, p_category text) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_from  date := case when p_category = 'distraction' then v_today else v_today + 1 end;
begin
  insert into public.app_rules (user_id, app_key, category, effective_from)
  values (v_user, p_app_key, p_category, v_from)
  on conflict (user_id, app_key, effective_from) do update set category = excluded.category;
  return v_from;
end $$;

-- Closing a goal (passed the exam / gave up) stops settlement from tomorrow on.
create function public.close_goal(p_goal uuid, p_status text) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app_private.require_user();
  v_from date := app_private.local_day(v_user, now()) + 1;
begin
  if p_status not in ('achieved', 'archived') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  update public.goals
     set status = p_status, closed_from = v_from
   where id = p_goal and user_id = v_user and status = 'active';
  if not found then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  return v_from;
end $$;

create function public.start_session(p_goal uuid, p_device uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); v_id uuid;
begin
  perform app_private.owned_device(v_user, p_device);
  if not exists (select 1 from public.goals where id = p_goal and user_id = v_user and status = 'active') then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  insert into public.study_sessions (user_id, goal_id, device_id)
  values (v_user, p_goal, p_device)
  returning id into v_id; -- unique index rejects a second active session
  return v_id;
end $$;

create function public.session_heartbeat(p_session uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); s public.study_sessions;
begin
  if not exists (select 1 from public.study_sessions where id = p_session and user_id = v_user) then
    raise exception 'unknown session' using errcode = '42501';
  end if;
  s := app_private.credit_session(p_session);
  return s.credited_seconds;
end $$;

create function public.end_session(p_session uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); s public.study_sessions;
begin
  if not exists (select 1 from public.study_sessions where id = p_session and user_id = v_user) then
    raise exception 'unknown session' using errcode = '42501';
  end if;
  s := app_private.credit_session(p_session, 'completed');
  return s.credited_seconds;
end $$;

-- p_events: [{ "app_key": "...", "started_at": "...", "ended_at": "..." }, ...] (max 200)
create function public.report_activity(p_device uuid, p_events jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  e       jsonb;
  v_total int := 0;
begin
  perform app_private.owned_device(v_user, p_device);
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 200 then
    raise exception 'invalid events payload' using errcode = '22023';
  end if;
  update public.devices set last_seen_at = now(), went_offline_at = null where id = p_device;

  for e in select * from jsonb_array_elements(p_events) loop
    v_total := v_total + app_private.record_activity(
      v_user, p_device, e ->> 'app_key',
      (e ->> 'started_at')::timestamptz, (e ->> 'ended_at')::timestamptz);
  end loop;
  return v_total;
end $$;

-- Called ONLY by the ingest-event Edge Function (service role) for iOS Shortcuts.
-- An "app opened" event has no duration, so it is charged as a fixed 5 minutes.
create function public.ingest_device_event(p_token_hash text, p_app_key text) returns int
language plpgsql security definer set search_path = '' as $$
declare d public.devices;
begin
  select * into d from public.devices
   where ingest_token_hash = p_token_hash and revoked_at is null;
  if not found then
    raise exception 'invalid token' using errcode = '28000';
  end if;
  -- rate limit: one event per app per device per 30 seconds
  if exists (select 1 from public.activity_events
              where device_id = d.id and app_key = p_app_key
                and created_at > now() - interval '30 seconds') then
    return 0;
  end if;
  update public.devices set last_seen_at = now() where id = d.id;
  return app_private.record_activity(d.user_id, d.id, p_app_key, now() - interval '5 minutes', now());
end $$;

-- =============================================================================
-- Privileges: lock down everything, then grant exactly what clients need.
-- =============================================================================
revoke all on all functions in schema app_private from public, anon, authenticated;

revoke all on function public.init_profile(text, text)              from public, anon;
revoke all on function public.register_device(text, text)           from public, anon;
revoke all on function public.issue_ingest_token(uuid)              from public, anon;
revoke all on function public.revoke_device(uuid)                   from public, anon;
revoke all on function public.device_ping(uuid, boolean)            from public, anon;
revoke all on function public.set_daily_commitment(uuid, int)       from public, anon;
revoke all on function public.set_app_rule(text, text)              from public, anon;
revoke all on function public.close_goal(uuid, text)                from public, anon;
revoke all on function public.start_session(uuid, uuid)             from public, anon;
revoke all on function public.session_heartbeat(uuid)               from public, anon;
revoke all on function public.end_session(uuid)                     from public, anon;
revoke all on function public.report_activity(uuid, jsonb)          from public, anon;
revoke all on function public.ingest_device_event(text, text)       from public, anon, authenticated;

grant execute on function public.init_profile(text, text)           to authenticated;
grant execute on function public.register_device(text, text)        to authenticated;
grant execute on function public.issue_ingest_token(uuid)           to authenticated;
grant execute on function public.revoke_device(uuid)                to authenticated;
grant execute on function public.device_ping(uuid, boolean)         to authenticated;
grant execute on function public.set_daily_commitment(uuid, int)    to authenticated;
grant execute on function public.set_app_rule(text, text)           to authenticated;
grant execute on function public.close_goal(uuid, text)             to authenticated;
grant execute on function public.start_session(uuid, uuid)          to authenticated;
grant execute on function public.session_heartbeat(uuid)            to authenticated;
grant execute on function public.end_session(uuid)                  to authenticated;
grant execute on function public.report_activity(uuid, jsonb)       to authenticated;
grant execute on function public.ingest_device_event(text, text)    to service_role;
