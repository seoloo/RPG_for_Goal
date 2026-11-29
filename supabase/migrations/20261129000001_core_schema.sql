-- =============================================================================
-- Core schema
--
-- Security model (see docs/SECURITY.md):
--   * Every table has RLS enabled. Clients may only READ their own rows.
--   * Clients can never write XP / HP / streak / settlements directly.
--     Those change only through SECURITY DEFINER functions in `app_private`,
--     a schema that is NOT exposed through the Data API.
--   * Time always comes from the database clock (now()), never from the client.
-- =============================================================================

create schema if not exists app_private;
revoke all on schema app_private from public;
alter default privileges in schema app_private revoke execute on functions from public;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  display_name     text check (char_length(display_name) <= 40),
  timezone         text not null default 'Asia/Seoul',
  day_reset_hour   smallint not null default 4 check (day_reset_hour between 0 and 23),
  -- timezone can be chosen exactly once; afterwards it is locked so the day
  -- boundary cannot be moved to dodge a settlement.
  timezone_locked  boolean not null default false,
  created_at       timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- character (one per user, written only by app_private.apply_stat_event)
-- -----------------------------------------------------------------------------
create table public.character_state (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  level       int not null default 1 check (level >= 1),
  xp_total    bigint not null default 0 check (xp_total >= 0),
  hp          int not null default 100,
  max_hp      int not null default 100,
  streak      int not null default 0 check (streak >= 0),
  deaths      int not null default 0 check (deaths >= 0),
  updated_at  timestamptz not null default now()
);

-- Append-only audit ledger of every XP/HP change.
create table public.stat_events (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  occurred_at  timestamptz not null default now(),
  xp_delta     int not null default 0,
  hp_delta     int not null default 0,
  reason       text not null check (reason in (
                 'day_success', 'day_fail', 'distraction_in_session',
                 'distraction_before_quota', 'signal_lost', 'agent_missing', 'death')),
  ref_id       uuid,
  local_day    date
);
create index stat_events_user_time_idx on public.stat_events (user_id, occurred_at desc);

-- -----------------------------------------------------------------------------
-- goals & commitments
-- -----------------------------------------------------------------------------
create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 80),
  kind         text not null default 'certification' check (kind in ('certification', 'skill', 'custom')),
  target_date  date,
  status       text not null default 'active' check (status in ('active', 'achieved', 'archived')),
  -- first game day the goal is no longer settled. Set only by close_goal(),
  -- always >= tomorrow, so closing a goal cannot dodge today's settlement.
  closed_from  date,
  created_at   timestamptz not null default now()
);
create index goals_user_idx on public.goals (user_id);

-- Append-only. The commitment for a day is the latest row whose
-- effective_from <= that day. Rows are created only via set_daily_commitment,
-- which never allows changing today's target.
create table public.daily_commitments (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  goal_id         uuid not null references public.goals (id) on delete cascade,
  effective_from  date not null,
  target_minutes  int not null check (target_minutes between 30 and 720 and target_minutes % 30 = 0),
  created_at      timestamptz not null default now(),
  unique (goal_id, effective_from)
);

-- -----------------------------------------------------------------------------
-- devices
-- -----------------------------------------------------------------------------
create table public.devices (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  platform           text not null check (platform in ('ios', 'android', 'windows', 'macos', 'web')),
  name               text not null check (char_length(name) between 1 and 60),
  last_seen_at       timestamptz,
  went_offline_at    timestamptz,
  -- sha256 hex of a per-device token used by the ingest-event Edge Function
  -- (iOS Shortcuts). The plain token is shown to the user once and never stored.
  ingest_token_hash  text unique,
  revoked_at         timestamptz,
  created_at         timestamptz not null default now()
);
create index devices_user_idx on public.devices (user_id);

-- -----------------------------------------------------------------------------
-- study sessions (credited time is computed server-side from heartbeats)
-- -----------------------------------------------------------------------------
create table public.study_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  goal_id            uuid not null references public.goals (id) on delete cascade,
  device_id          uuid not null references public.devices (id) on delete cascade,
  started_at         timestamptz not null default now(),
  last_heartbeat_at  timestamptz not null default now(),
  ended_at           timestamptz,
  credited_seconds   int not null default 0 check (credited_seconds >= 0),
  status             text not null default 'active' check (status in ('active', 'completed', 'aborted'))
);
create unique index study_sessions_one_active_per_user
  on public.study_sessions (user_id) where status = 'active';
create index study_sessions_user_time_idx on public.study_sessions (user_id, started_at desc);

-- -----------------------------------------------------------------------------
-- app classification
-- -----------------------------------------------------------------------------
create table public.default_app_rules (
  app_key   text primary key check (char_length(app_key) <= 120),
  category  text not null check (category in ('distraction', 'study', 'neutral'))
);

-- Append-only per-user overrides. Loosening a rule only takes effect the next
-- game day (see set_app_rule) so you cannot whitelist YouTube mid-session.
create table public.app_rules (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  app_key         text not null check (char_length(app_key) <= 120),
  category        text not null check (category in ('distraction', 'study', 'neutral')),
  effective_from  date not null,
  created_at      timestamptz not null default now(),
  unique (user_id, app_key, effective_from)
);

create table public.activity_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  device_id   uuid not null references public.devices (id) on delete cascade,
  app_key     text not null check (char_length(app_key) <= 120),
  category    text not null check (category in ('distraction', 'study', 'neutral')),
  started_at  timestamptz not null,
  ended_at    timestamptz not null check (ended_at > started_at),
  hp_charged  int not null default 0,
  created_at  timestamptz not null default now(),
  unique (device_id, app_key, started_at)
);
create index activity_events_user_time_idx on public.activity_events (user_id, started_at desc);

-- -----------------------------------------------------------------------------
-- settlements & anti-tamper bookkeeping
-- -----------------------------------------------------------------------------
create table public.day_settlements (
  goal_id          uuid not null references public.goals (id) on delete cascade,
  local_day        date not null,
  user_id          uuid not null references public.profiles (id) on delete cascade,
  target_minutes   int not null,
  studied_minutes  int not null,
  success          boolean not null,
  xp_delta         int not null,
  hp_delta         int not null,
  settled_at       timestamptz not null default now(),
  primary key (goal_id, local_day)
);

create table public.device_presence_violations (
  session_id  uuid not null references public.study_sessions (id) on delete cascade,
  device_id   uuid not null references public.devices (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (session_id, device_id)
);

-- -----------------------------------------------------------------------------
-- collection
-- -----------------------------------------------------------------------------
create table public.collectible_defs (
  id      text primary key,
  name    text not null,
  rarity  text not null check (rarity in ('common', 'rare', 'epic', 'legendary')),
  weight  numeric not null check (weight > 0)
);

create table public.user_collectibles (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  collectible_id  text not null references public.collectible_defs (id),
  count           int not null default 1 check (count >= 1),
  first_obtained  timestamptz not null default now(),
  primary key (user_id, collectible_id)
);

-- =============================================================================
-- Row Level Security: read-own only, everything else denied by default.
-- =============================================================================
alter table public.profiles                   enable row level security;
alter table public.character_state            enable row level security;
alter table public.stat_events                enable row level security;
alter table public.goals                      enable row level security;
alter table public.daily_commitments          enable row level security;
alter table public.devices                    enable row level security;
alter table public.study_sessions             enable row level security;
alter table public.default_app_rules          enable row level security;
alter table public.app_rules                  enable row level security;
alter table public.activity_events            enable row level security;
alter table public.day_settlements            enable row level security;
alter table public.device_presence_violations enable row level security;
alter table public.collectible_defs           enable row level security;
alter table public.user_collectibles          enable row level security;

-- Nothing is readable or writable without signing in.
revoke all on all tables in schema public from anon;

-- Clients read through RLS and write only through RPCs, except `goals`
-- (no game value attached) which allows limited direct edits.
revoke insert, update, delete, truncate on all tables in schema public from authenticated;

create policy "read own profile"     on public.profiles          for select to authenticated using (id = (select auth.uid()));
create policy "read own character"   on public.character_state   for select to authenticated using (user_id = (select auth.uid()));
create policy "read own stat events" on public.stat_events       for select to authenticated using (user_id = (select auth.uid()));
create policy "read own goals"       on public.goals             for select to authenticated using (user_id = (select auth.uid()));
create policy "read own commitments" on public.daily_commitments for select to authenticated using (user_id = (select auth.uid()));
create policy "read own devices"     on public.devices           for select to authenticated using (user_id = (select auth.uid()));
create policy "read own sessions"    on public.study_sessions    for select to authenticated using (user_id = (select auth.uid()));
create policy "read own app rules"   on public.app_rules         for select to authenticated using (user_id = (select auth.uid()));
create policy "read own activity"    on public.activity_events   for select to authenticated using (user_id = (select auth.uid()));
create policy "read own settlements" on public.day_settlements   for select to authenticated using (user_id = (select auth.uid()));
create policy "read own collection"  on public.user_collectibles for select to authenticated using (user_id = (select auth.uid()));
create policy "read default rules"   on public.default_app_rules for select to authenticated using (true);
create policy "read collectible defs" on public.collectible_defs for select to authenticated using (true);
-- device_presence_violations: no policy -> invisible to clients.

grant insert (title, kind, target_date) on public.goals to authenticated;
grant update (title, target_date) on public.goals to authenticated; -- status only via close_goal()
create policy "create own goals" on public.goals for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "edit own goals" on public.goals for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- goals.user_id is filled from the JWT, never from the request body.
create function app_private.set_goal_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.user_id := auth.uid();
  if new.user_id is null then
    raise exception 'not authenticated';
  end if;
  return new;
end $$;

create trigger goals_set_owner before insert on public.goals
  for each row execute function app_private.set_goal_owner();

-- -----------------------------------------------------------------------------
-- bootstrap a profile + character for every new auth user
-- -----------------------------------------------------------------------------
create function app_private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.character_state (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function app_private.handle_new_user();

-- -----------------------------------------------------------------------------
-- reference data
-- -----------------------------------------------------------------------------
insert into public.default_app_rules (app_key, category) values
  ('web:youtube', 'distraction'), ('web:netflix', 'distraction'), ('web:instagram', 'distraction'),
  ('web:tiktok', 'distraction'), ('web:twitch', 'distraction'), ('web:chzzk', 'distraction'),
  ('web:soop', 'distraction'), ('web:namuwiki', 'distraction'), ('web:reddit', 'distraction'),
  ('web:x', 'distraction'), ('web:webtoon', 'distraction'),
  ('win:steam.exe', 'distraction'), ('win:leagueclient.exe', 'distraction'),
  ('win:league of legends.exe', 'distraction'), ('win:battle.net.exe', 'distraction'),
  ('win:discord.exe', 'distraction'),
  ('android:com.google.android.youtube', 'distraction'), ('android:com.instagram.android', 'distraction'),
  ('android:com.zhiliaoapp.musically', 'distraction'), ('android:com.netflix.mediaclient', 'distraction'),
  ('ios:youtube', 'distraction'), ('ios:instagram', 'distraction'), ('ios:tiktok', 'distraction'),
  ('ios:screen-time-selection', 'distraction');

insert into public.collectible_defs (id, name, rarity, weight) values
  ('slime_ink', '잉크 슬라임', 'common', 50),
  ('owl_scribe', '서기 올빼미', 'common', 50),
  ('golem_desk', '책상 골렘', 'rare', 20),
  ('fox_focus', '집중의 여우', 'rare', 20),
  ('dragon_deadline', '마감의 용', 'epic', 6),
  ('phoenix_retry', '재시험 불사조', 'legendary', 1);
