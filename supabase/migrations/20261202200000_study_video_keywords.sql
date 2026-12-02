-- Study videos (docs/GAME_DESIGN.md "공부 영상").
--
-- The player keeps a list of study keywords. On the PC a YouTube window whose
-- title holds one is reported as 'web:youtube-study' instead of 'web:youtube'
-- (packages/core/src/tracking/study-video.ts); the title never leaves the PC.
-- That key is 'study', so it is neither blocked nor charged.
--
-- Same shape as app rules: adding a keyword loosens the rules, so it applies
-- from the next game day; removing one applies at once. At most
-- study_keyword_max keywords; words that alone would open most of YouTube are
-- refused (same list as the core). Study videos count for at most
-- study_video_daily_cap_minutes a game day; past that they are plain YouTube.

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

create table public.study_keywords (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  keyword     text not null check (char_length(keyword) between 1 and 30),
  -- in force on game days added_on <= d < removed_on
  added_on    date not null,
  removed_on  date,
  created_at  timestamptz not null default now()
);
create unique index study_keywords_current_idx on public.study_keywords (user_id, keyword) where removed_on is null;

alter table public.study_keywords enable row level security;
create policy "read own study keywords" on public.study_keywords for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.study_keywords from anon;
revoke insert, update, delete on public.study_keywords from authenticated;
grant select on public.study_keywords to authenticated;

insert into public.default_app_rules (app_key, category) values ('web:youtube-study', 'study')
on conflict (app_key) do update set category = excluded.category;

-- Mirrors core studyKeywordProblem: null when the (normalized) keyword is usable.
create function app_private.study_keyword_problem(p_keyword text) returns text
language sql immutable set search_path = '' as $$
  select case
    when char_length(p_keyword) > 30 then 'too_long'
    when char_length(regexp_replace(p_keyword, '\s', '', 'g'))
         < case when p_keyword ~ '^[\x20-\x7e]+$' then 3 else 2 end then 'too_short'
    when regexp_replace(p_keyword, '\s', '', 'g') = any (array[
      '금융', '주식', '투자', '코인', '비트코인', '경제', '부동산', '데이터', '재테크', '뉴스',
      '은행', '증권', '환율', '금리', '돈', '공부', '강의', '강좌', '영상', '리뷰', '꿀팁',
      '브이로그', '쇼츠', '유튜브', 'youtube', 'shorts', 'vlog', 'study', 'news']) then 'too_broad'
  end
$$;
revoke all on function app_private.study_keyword_problem(text) from public, anon, authenticated;

create function app_private.normalize_study_keyword(p_raw text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(btrim(coalesce(p_raw, '')), '\s+', ' ', 'g'))
$$;
revoke all on function app_private.normalize_study_keyword(text) from public, anon, authenticated;

create function app_private.study_keywords_on(p_user uuid, p_day date) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(k.keyword order by k.keyword), '{}')
    from public.study_keywords k
   where k.user_id = p_user and k.added_on <= p_day and (k.removed_on is null or k.removed_on > p_day)
$$;
revoke all on function app_private.study_keywords_on(uuid, date) from public, anon, authenticated;

-- Seconds of study video recorded on a game day.
create function app_private.study_video_seconds(p_user uuid, p_day date) returns int
language sql stable set search_path = '' as $$
  select coalesce(sum(extract(epoch from (e.ended_at - e.started_at))), 0)::int
    from public.activity_events e
   where e.user_id = p_user and e.app_key = 'web:youtube-study'
     and e.started_at > now() - interval '3 days'
     and app_private.local_day(p_user, e.started_at) = p_day
$$;
revoke all on function app_private.study_video_seconds(uuid, date) from public, anon, authenticated;

-- Returns the game day the keyword applies from (tomorrow; the existing day if already listed).
create function public.add_study_keyword(p_keyword text) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_word  text := app_private.normalize_study_keyword(p_keyword);
  v_from  date;
begin
  if app_private.study_keyword_problem(v_word) is not null then
    raise exception 'invalid keyword' using errcode = '22023';
  end if;
  perform 1 from public.profiles where id = v_user for update; -- one add at a time per user
  select added_on into v_from from public.study_keywords
   where user_id = v_user and keyword = v_word and removed_on is null;
  if found then
    return v_from;
  end if;
  if (select count(*) from public.study_keywords where user_id = v_user and removed_on is null)
     >= app_private.b('study_keyword_max')::int then
    raise exception 'too many keywords' using errcode = '54000';
  end if;
  insert into public.study_keywords (user_id, keyword, added_on) values (v_user, v_word, v_today + 1);
  return v_today + 1;
end $$;
revoke all on function public.add_study_keyword(text) from public, anon;
grant execute on function public.add_study_keyword(text) to authenticated;

-- Stricter, so at once.
create function public.remove_study_keyword(p_keyword text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
begin
  update public.study_keywords
     set removed_on = v_today
   where user_id = v_user and keyword = app_private.normalize_study_keyword(p_keyword) and removed_on is null;
end $$;
revoke all on function public.remove_study_keyword(text) from public, anon;
grant execute on function public.remove_study_keyword(text) to authenticated;

-- { keywords: [{ keyword, added_on, active }], used_minutes, cap_minutes, max }
create function public.get_study_keywords() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
begin
  return jsonb_build_object(
    'keywords', coalesce((
      select jsonb_agg(jsonb_build_object('keyword', k.keyword, 'added_on', k.added_on,
                                          'active', k.added_on <= v_today) order by k.keyword)
        from public.study_keywords k where k.user_id = v_user and k.removed_on is null), '[]'::jsonb),
    'used_minutes', app_private.study_video_seconds(v_user, v_today) / 60,
    'cap_minutes', app_private.b('study_video_daily_cap_minutes')::int,
    'max', app_private.b('study_keyword_max')::int);
end $$;
revoke all on function public.get_study_keywords() from public, anon;
grant execute on function public.get_study_keywords() to authenticated;

-- Same as 20261202160000, plus the study keywords for the PC.
create or replace function public.get_blocking_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_block boolean;
  v_keys  text[];
  v_words text[];
  v_left  int;
begin
  v_block := exists (select 1 from public.study_sessions s
                      where s.user_id = v_user and s.status = 'active')
             or (app_private.hard_mode_on(v_user, v_today) and app_private.quota_open(v_user, v_today));

  select coalesce(array_agg(k.app_key order by k.app_key), '{}') into v_keys
    from (select d.app_key from public.default_app_rules d
          union
          select r.app_key from public.app_rules r where r.user_id = v_user) k
   where app_private.classify(v_user, k.app_key, v_today) = 'distraction';

  -- Study keywords in force today; none once today's study-video cap is used up,
  -- so the PC reports such videos as plain web:youtube again.
  v_left := greatest(0, app_private.b('study_video_daily_cap_minutes')::int * 60
                        - app_private.study_video_seconds(v_user, v_today));
  v_words := case when v_left > 0 then app_private.study_keywords_on(v_user, v_today) else '{}' end;

  return jsonb_build_object('block', v_block, 'distraction_keys', to_jsonb(v_keys),
                            'study_keywords', to_jsonb(v_words), 'study_video_left_minutes', v_left / 60);
end $$;

-- Same as 20261202160000, plus study videos.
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

  -- A study video only counts as one while the player has keywords in force and
  -- today's cap is not used up; otherwise it is plain YouTube.
  v_app := p_app_key;
  if v_app = 'web:youtube-study'
     and (cardinality(app_private.study_keywords_on(p_user, v_day)) = 0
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
