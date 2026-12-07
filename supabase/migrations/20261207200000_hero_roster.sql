-- Hero roster (docs/GAME_DESIGN.md "캐릭터 도감").
--
-- Ten heroes, each with its own level, XP and HP. The streak, deaths count,
-- collection, goals and bosses stay with the account.
--
--   * character_state keeps the hero playing now, so every rule that changes
--     XP/HP (apply_stat_event, settle_user_day, reset_character, ...) is untouched
--     and only ever hits the current hero.
--   * public.heroes keeps every unlocked hero. The current hero's row is a copy
--     from when it was last swapped out; its live numbers are in character_state.
--   * The first pick names the progress the player already has (no number changes).
--   * A switch applies from the next game day ("예외 없음": nobody hides a hurt
--     hero behind a fresh one on a bad day). settle_due_days swaps after the
--     past days are settled, so yesterday's result still lands on yesterday's hero.
--   * The n-th hero unlocks once the sum of all heroes' levels reaches
--     hero_unlock_levels()[n] (mirrors packages/core BALANCE.heroUnlockTotalLevels).

alter table public.character_state
  add column hero_id        text,
  add column next_hero_id   text,
  add column next_hero_from date;

-- Mirrors packages/core HERO_IDS.
create function app_private.hero_ids() returns text[]
language sql immutable set search_path = '' as $$
  select array['ink_mage', 'book_knight', 'fox_scholar', 'clockwork_doll', 'night_pilgrim',
               'cat_thief', 'map_explorer', 'paper_samurai', 'star_astrologer', 'mushroom_druid']
$$;
revoke all on function app_private.hero_ids() from public, anon, authenticated;

-- Mirrors packages/core BALANCE.heroUnlockTotalLevels.
create function app_private.hero_unlock_levels() returns int[]
language sql immutable set search_path = '' as $$
  select array[0, 5, 10, 15, 20, 30, 40, 50, 65, 80]
$$;
revoke all on function app_private.hero_unlock_levels() from public, anon, authenticated;

create table public.heroes (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  hero_id     text not null,
  level       int not null default 1 check (level >= 1),
  xp_total    bigint not null default 0 check (xp_total >= 0),
  hp          int not null,
  max_hp      int not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, hero_id)
);

alter table public.heroes enable row level security;
create policy "read own heroes" on public.heroes for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.heroes from anon;
revoke insert, update, delete, truncate on public.heroes from authenticated;
grant select on public.heroes to authenticated;

-- Sum of all unlocked heroes' levels, the current one at its live level.
create function app_private.hero_total_level(p_user uuid) returns int
language sql stable set search_path = '' as $$
  select coalesce(sum(case when h.hero_id = c.hero_id then c.level else h.level end), 0)::int
    from public.heroes h
    join public.character_state c on c.user_id = h.user_id
   where h.user_id = p_user
$$;
revoke all on function app_private.hero_total_level(uuid) from public, anon, authenticated;

-- Swaps in the hero picked for p_today or earlier. Called by settle_due_days
-- once the past days are settled.
create function app_private.apply_hero_switch(p_user uuid, p_today date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  s public.character_state;
  h public.heroes;
begin
  select * into s from public.character_state where user_id = p_user for update;
  if not found or s.next_hero_id is null or s.next_hero_from > p_today then
    return false;
  end if;

  select * into h from public.heroes where user_id = p_user and hero_id = s.next_hero_id;
  if not found or s.hero_id is null then
    update public.character_state set next_hero_id = null, next_hero_from = null where user_id = p_user;
    return false;
  end if;

  update public.heroes
     set level = s.level, xp_total = s.xp_total, hp = s.hp, max_hp = s.max_hp
   where user_id = p_user and hero_id = s.hero_id;

  update public.character_state
     set hero_id = h.hero_id, level = h.level, xp_total = h.xp_total, hp = h.hp, max_hp = h.max_hp,
         next_hero_id = null, next_hero_from = null, updated_at = now()
   where user_id = p_user;
  return true;
end $$;
revoke all on function app_private.apply_hero_switch(uuid, date) from public, anon, authenticated;

-- Picks the hero to play. The first pick takes over the current progress at
-- once; later picks apply from the next game day (picking the current hero
-- cancels a pending switch). Returns the game day it applies from.
create function public.choose_hero(p_hero text) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  s       public.character_state;
begin
  if p_hero is null or not (p_hero = any (app_private.hero_ids())) then
    raise exception 'unknown hero' using errcode = '22023';
  end if;
  select * into s from public.character_state where user_id = v_user for update;
  if not found then
    raise exception 'character missing' using errcode = '55000';
  end if;

  if s.hero_id is null then
    insert into public.heroes (user_id, hero_id, level, xp_total, hp, max_hp)
    values (v_user, p_hero, s.level, s.xp_total, s.hp, s.max_hp);
    update public.character_state set hero_id = p_hero where user_id = v_user;
    return v_today;
  end if;

  if not exists (select 1 from public.heroes where user_id = v_user and hero_id = p_hero) then
    raise exception 'hero locked' using errcode = '42501';
  end if;
  if p_hero = s.hero_id then
    update public.character_state set next_hero_id = null, next_hero_from = null where user_id = v_user;
    return v_today;
  end if;
  update public.character_state
     set next_hero_id = p_hero, next_hero_from = v_today + 1
   where user_id = v_user;
  return v_today + 1;
end $$;
revoke all on function public.choose_hero(text) from public, anon;
grant execute on function public.choose_hero(text) to authenticated;

-- Opens one more hero at level 1 and full HP, when the sum of levels allows it.
-- It joins the roster only; playing it is a choose_hero away.
create function public.unlock_hero(p_hero text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user    uuid := app_private.require_user();
  s         public.character_state;
  v_count   int;
  v_allowed int;
  v_max     int := app_private.max_hp(1);
begin
  if p_hero is null or not (p_hero = any (app_private.hero_ids())) then
    raise exception 'unknown hero' using errcode = '22023';
  end if;
  select * into s from public.character_state where user_id = v_user for update;
  if not found or s.hero_id is null then
    raise exception 'pick a first hero' using errcode = '55000';
  end if;
  if exists (select 1 from public.heroes where user_id = v_user and hero_id = p_hero) then
    raise exception 'already unlocked' using errcode = '55000';
  end if;

  select count(*)::int into v_count from public.heroes where user_id = v_user;
  select count(*)::int into v_allowed
    from unnest(app_private.hero_unlock_levels()) t
   where t <= app_private.hero_total_level(v_user);
  if v_count >= v_allowed then
    raise exception 'not unlocked yet' using errcode = '55000';
  end if;

  insert into public.heroes (user_id, hero_id, level, xp_total, hp, max_hp)
  values (v_user, p_hero, 1, 0, v_max, v_max);
end $$;
revoke all on function public.unlock_hero(text) from public, anon;
grant execute on function public.unlock_hero(text) to authenticated;

-- Same as 20261207150000, plus the hero switch once the past days are settled
-- (not while a session from a past day still runs: that day is not settled yet).
create or replace function app_private.settle_due_days() returns void
language plpgsql security definer set search_path = '' as $$
declare
  u       record;
  d       date;
  v_today date;
  v_res   boolean;
begin
  -- split sessions running across a day end first, so the finished day has all its time
  perform app_private.rollover_sessions();

  for u in select p.id, p.created_at from public.profiles p loop
    v_today := app_private.local_day(u.id, now());

    for d in
      select gs::date
        from generate_series(
               greatest(v_today - 7, app_private.local_day(u.id, u.created_at))::timestamp,
               (v_today - 1)::timestamp,
               interval '1 day') gs
    loop
      -- after the rollover above this only happens if day_ends_at is still ahead
      -- for that session (cannot for a past day); kept as a safety net
      continue when exists (
        select 1 from public.study_sessions s
         where s.user_id = u.id and s.status = 'active'
           and app_private.local_day(u.id, s.started_at) = d);

      v_res := app_private.settle_user_day(u.id, d);
      if v_res is not null then
        update public.character_state
           set streak = case when v_res then streak + 1 else 0 end
         where user_id = u.id;
      end if;

      perform app_private.check_bosses(u.id, d);
    end loop;

    if not exists (
      select 1 from public.study_sessions s
       where s.user_id = u.id and s.status = 'active'
         and app_private.local_day(u.id, s.started_at) < v_today) then
      perform app_private.apply_hero_switch(u.id, v_today);
    end if;
  end loop;
end $$;
