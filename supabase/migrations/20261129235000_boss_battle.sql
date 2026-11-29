-- A. D-Day boss (docs/GAME_DESIGN.md 7장).
-- A goal can have one boss: "study N hours by the exam date". Study minutes on
-- that goal (from the day the boss appeared) are its damage. Defeat it by the
-- deadline -> one-time XP reward + one guaranteed epic-or-better collectible.
-- Same anti-dodge rule as everything else: making the boss harder applies now,
-- making it easier (fewer hours / later deadline) only from the next game day.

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
  'signal_lost', 'agent_missing', 'death', 'boss_defeated'));

-- -----------------------------------------------------------------------------
-- tables
-- -----------------------------------------------------------------------------
-- One boss per goal. Outcome columns are written only by the settlement.
create table public.goal_bosses (
  goal_id             uuid primary key references public.goals (id) on delete cascade,
  user_id             uuid not null references public.profiles (id) on delete cascade,
  started_on          date not null,
  defeated_on         date,
  fled_on             date,
  reward_xp           int not null default 0,
  reward_collectible  text references public.collectible_defs (id),
  created_at          timestamptz not null default now(),
  check (defeated_on is null or fled_on is null)
);
create index goal_bosses_user_idx on public.goal_bosses (user_id);

-- Append-only, like daily_commitments: the plan for a day is the latest row
-- whose effective_from <= that day.
create table public.boss_plans (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  goal_id         uuid not null references public.goal_bosses (goal_id) on delete cascade,
  effective_from  date not null,
  deadline        date not null,
  total_minutes   int not null check (total_minutes > 0),
  created_at      timestamptz not null default now(),
  unique (goal_id, effective_from)
);

alter table public.goal_bosses enable row level security;
alter table public.boss_plans  enable row level security;
revoke all on public.goal_bosses, public.boss_plans from anon;
revoke insert, update, delete, truncate on public.goal_bosses, public.boss_plans from authenticated;
create policy "read own bosses"     on public.goal_bosses for select to authenticated using (user_id = (select auth.uid()));
create policy "read own boss plans" on public.boss_plans  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.goal_bosses, public.boss_plans to authenticated;

-- -----------------------------------------------------------------------------
-- helpers
-- -----------------------------------------------------------------------------
create function app_private.boss_plan_for(p_goal uuid, p_day date) returns public.boss_plans
language sql stable set search_path = '' as $$
  select * from public.boss_plans
   where goal_id = p_goal and effective_from <= p_day
   order by effective_from desc
   limit 1
$$;

-- Study minutes that hit the boss: sessions on the goal from started_on to p_through.
create function app_private.boss_damage_minutes(p_user uuid, p_goal uuid, p_from date, p_through date) returns int
language sql stable set search_path = '' as $$
  select coalesce(sum(s.credited_seconds), 0)::int / 60
    from public.study_sessions s
   where s.user_id = p_user and s.goal_id = p_goal
     and app_private.local_day(p_user, s.started_at) between p_from and p_through
$$;

-- Mirrors packages/core bossRewardXp.
create function app_private.boss_reward_xp(p_total_minutes int) returns int
language sql immutable set search_path = '' as $$
  select least(
    app_private.b('boss_reward_base_xp') + app_private.b('boss_reward_xp_per_hour') * (p_total_minutes / 60),
    app_private.b('boss_reward_xp_cap'))::int
$$;

-- Like roll_collectible, but only among the given rarities.
create function app_private.roll_collectible_from(p_user uuid, p_rarities text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id text;
begin
  select id into v_id from public.collectible_defs
   where rarity = any (p_rarities)
   order by -ln(1.0 - random()) / weight
   limit 1;
  if v_id is not null then
    insert into public.user_collectibles (user_id, collectible_id) values (p_user, v_id)
    on conflict (user_id, collectible_id) do update set count = public.user_collectibles.count + 1;
  end if;
  return v_id;
end $$;

-- Called by the settlement once per finished game day, in day order.
create function app_private.check_bosses(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b       record;
  v_plan  public.boss_plans;
  v_dmg   int;
  v_xp    int;
  v_item  text;
begin
  for b in
    select gb.goal_id, gb.started_on
      from public.goal_bosses gb
      join public.goals g on g.id = gb.goal_id
     where gb.user_id = p_user
       and gb.defeated_on is null and gb.fled_on is null
       and gb.started_on <= p_day
       and (g.closed_from is null or p_day < g.closed_from)
     for update of gb
  loop
    v_plan := app_private.boss_plan_for(b.goal_id, p_day);
    continue when v_plan.id is null;
    v_dmg := app_private.boss_damage_minutes(p_user, b.goal_id, b.started_on, p_day);

    if v_dmg >= v_plan.total_minutes and p_day <= v_plan.deadline then
      v_xp   := app_private.boss_reward_xp(v_plan.total_minutes);
      v_item := app_private.roll_collectible_from(p_user, array['epic', 'legendary']);
      update public.goal_bosses
         set defeated_on = p_day, reward_xp = v_xp, reward_collectible = v_item
       where goal_id = b.goal_id;
      perform app_private.apply_stat_event(p_user, v_xp, 0, 'boss_defeated', b.goal_id, p_day);
    elsif p_day >= v_plan.deadline then
      update public.goal_bosses set fled_on = p_day where goal_id = b.goal_id;
    end if;
  end loop;
end $$;

-- Same as 20261129000002 plus check_bosses after each settled day.
create or replace function app_private.settle_due_days() returns void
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

      perform app_private.check_bosses(u.id, d);
    end loop;
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- client RPCs
-- -----------------------------------------------------------------------------
-- Creates the boss, or changes its plan. Returns the game day the plan applies from.
-- Harder (more hours AND not a later deadline) -> today; anything easier -> tomorrow.
create function public.set_boss_plan(p_goal uuid, p_deadline date, p_total_hours int) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user    uuid := app_private.require_user();
  v_today   date := app_private.local_day(v_user, now());
  v_boss    public.goal_bosses;
  v_current public.boss_plans;
  v_from    date;
  v_minutes int;
begin
  if not exists (select 1 from public.goals where id = p_goal and user_id = v_user and status = 'active') then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  if p_total_hours is null or p_deadline is null
     or p_total_hours < app_private.b('boss_min_hours')
     or p_total_hours > app_private.b('boss_max_hours')
     or p_deadline <= v_today then
    raise exception 'invalid boss plan' using errcode = '22023';
  end if;
  v_minutes := p_total_hours * 60;

  select * into v_boss from public.goal_bosses where goal_id = p_goal for update;
  if not found then
    if p_deadline < v_today + app_private.b('boss_min_days')::int then
      raise exception 'deadline too close' using errcode = '22023';
    end if;
    insert into public.goal_bosses (goal_id, user_id, started_on) values (p_goal, v_user, v_today);
    v_from := v_today;
  else
    if v_boss.defeated_on is not null or v_boss.fled_on is not null then
      raise exception 'boss already finished' using errcode = '55000';
    end if;
    v_current := app_private.boss_plan_for(p_goal, v_today);
    v_from := case
      when v_minutes >= v_current.total_minutes and p_deadline <= v_current.deadline then v_today
      else v_today + 1
    end;
  end if;

  insert into public.boss_plans (user_id, goal_id, effective_from, deadline, total_minutes)
  values (v_user, p_goal, v_from, p_deadline, v_minutes)
  on conflict (goal_id, effective_from)
    do update set deadline = excluded.deadline, total_minutes = excluded.total_minutes;
  return v_from;
end $$;

-- Every boss of the user with live progress:
-- [{ goal_id, title, status ('active'|'defeated'|'fled'), started_on, deadline, total_minutes,
--    damage_minutes, days_left, enraged, reward_xp, reward_collectible,
--    pending: { effective_from, deadline, total_minutes } | null }]
create function public.get_boss_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_out   jsonb;
begin
  select coalesce(jsonb_agg(x order by x.started_on), '[]'::jsonb) into v_out
  from (
    select gb.goal_id, g.title, gb.started_on,
           case when gb.defeated_on is not null then 'defeated'
                when gb.fled_on is not null then 'fled'
                else 'active' end as status,
           p.deadline, p.total_minutes,
           app_private.boss_damage_minutes(
             v_user, gb.goal_id, gb.started_on, coalesce(gb.defeated_on, gb.fled_on, v_today)) as damage_minutes,
           p.deadline - v_today as days_left,
           (gb.defeated_on is null and gb.fled_on is null
             and p.deadline - v_today <= app_private.b('boss_rage_days')
             and app_private.boss_damage_minutes(v_user, gb.goal_id, gb.started_on, v_today)::numeric
                 < p.total_minutes::numeric * (v_today - gb.started_on + 1) / greatest(1, p.deadline - gb.started_on + 1)
           ) as enraged,
           gb.reward_xp, gb.reward_collectible,
           (select jsonb_build_object('effective_from', n.effective_from, 'deadline', n.deadline,
                                      'total_minutes', n.total_minutes)
              from public.boss_plans n
             where n.goal_id = gb.goal_id and n.effective_from > v_today
               and gb.defeated_on is null and gb.fled_on is null
             order by n.effective_from desc limit 1) as pending
      from public.goal_bosses gb
      join public.goals g on g.id = gb.goal_id
      cross join lateral app_private.boss_plan_for(gb.goal_id, coalesce(gb.defeated_on, gb.fled_on, v_today)) p
     where gb.user_id = v_user
  ) x;
  return v_out;
end $$;

revoke all on function app_private.boss_plan_for(uuid, date)                    from public, anon, authenticated;
revoke all on function app_private.boss_damage_minutes(uuid, uuid, date, date)  from public, anon, authenticated;
revoke all on function app_private.boss_reward_xp(int)                          from public, anon, authenticated;
revoke all on function app_private.roll_collectible_from(uuid, text[])          from public, anon, authenticated;
revoke all on function app_private.check_bosses(uuid, date)                     from public, anon, authenticated;

revoke all on function public.set_boss_plan(uuid, date, int) from public, anon;
revoke all on function public.get_boss_status()              from public, anon;
grant execute on function public.set_boss_plan(uuid, date, int) to authenticated;
grant execute on function public.get_boss_status()              to authenticated;
