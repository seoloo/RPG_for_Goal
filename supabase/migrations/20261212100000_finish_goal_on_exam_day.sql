-- On the exam day there is nothing left to study for. A goal whose exam boss has
-- its planned hours filled, once the boss's exam date has come, can be finished
-- as achieved the same day: it leaves today's quota and settlement at once and
-- the boss falls right away. Before the exam date, without filled hours, without
-- a boss, or when giving up, closing still takes effect from tomorrow.

-- The goal's boss still stands, its exam date (plan deadline) is p_day or earlier
-- and the study since the summon covers the planned hours.
create function app_private.exam_cleared(p_user uuid, p_goal uuid, p_day date) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_started date;
  v_plan    public.boss_plans;
begin
  select gb.started_on into v_started
    from public.goal_bosses gb
   where gb.goal_id = p_goal and gb.user_id = p_user
     and gb.defeated_on is null and gb.fled_on is null;
  if not found then
    return false;
  end if;
  v_plan := app_private.boss_plan_for(p_goal, p_day);
  if v_plan.id is null or p_day < v_plan.deadline then
    return false;
  end if;
  return app_private.boss_damage_minutes(p_user, p_goal, v_started, p_day) >= v_plan.total_minutes;
end $$;

-- Marks the boss defeated on p_day and pays its reward, unless a reward was
-- already paid (a boss brought back by 20261211170000): never pay twice.
create function app_private.defeat_boss(p_user uuid, p_goal uuid, p_day date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_paid int;
  v_plan public.boss_plans;
  v_xp   int;
  v_item text;
begin
  select gb.reward_xp into v_paid
    from public.goal_bosses gb
   where gb.goal_id = p_goal and gb.user_id = p_user
     and gb.defeated_on is null and gb.fled_on is null
     for update;
  if not found then
    return;
  end if;
  if v_paid > 0 then
    update public.goal_bosses set defeated_on = p_day where goal_id = p_goal;
    return;
  end if;
  v_plan := app_private.boss_plan_for(p_goal, p_day);
  v_xp   := app_private.boss_reward_xp(v_plan.total_minutes);
  v_item := app_private.roll_collectible_from(p_user, array['epic', 'legendary']);
  update public.goal_bosses
     set defeated_on = p_day, reward_xp = v_xp, reward_collectible = v_item
   where goal_id = p_goal;
  perform app_private.apply_stat_event(p_user, v_xp, 0, 'boss_defeated', p_goal, p_day);
end $$;

-- Same as 20261211170000, with the payout moved into defeat_boss.
create or replace function app_private.check_bosses(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b      record;
  v_plan public.boss_plans;
  v_dmg  int;
begin
  for b in
    select gb.goal_id, gb.started_on,
           (g.status = 'achieved' and g.closed_from = p_day + 1) is true as finishing
      from public.goal_bosses gb
      join public.goals g on g.id = gb.goal_id
     where gb.user_id = p_user
       and gb.defeated_on is null and gb.fled_on is null
       and gb.started_on <= p_day
       and (g.closed_from is null or p_day < g.closed_from)
  loop
    v_plan := app_private.boss_plan_for(b.goal_id, p_day);
    continue when v_plan.id is null;
    v_dmg := app_private.boss_damage_minutes(p_user, b.goal_id, b.started_on, p_day);

    if v_dmg < v_plan.total_minutes then
      if p_day >= v_plan.deadline then
        update public.goal_bosses set fled_on = p_day where goal_id = b.goal_id;
      end if;
    elsif b.finishing then
      perform app_private.defeat_boss(p_user, b.goal_id, p_day);
    end if;
  end loop;
end $$;

-- Closing a goal stops settlement from tomorrow on, except an achieved goal whose
-- exam is cleared (exam_cleared): that one stops today. A goal already closing
-- tomorrow as achieved may be moved to today the same way.
create or replace function public.close_goal(p_goal uuid, p_status text) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_now   boolean;
  v_from  date;
  s       record;
begin
  if p_status not in ('achieved', 'archived') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  if not exists (select 1 from public.goals where id = p_goal and user_id = v_user) then
    raise exception 'unknown goal' using errcode = '42501';
  end if;

  v_now  := p_status = 'achieved' and app_private.exam_cleared(v_user, p_goal, v_today);
  v_from := case when v_now then v_today else v_today + 1 end;

  -- a study session still running on the goal ends now, credited as usual
  if v_now then
    for s in
      select id from public.study_sessions
       where user_id = v_user and goal_id = p_goal and status = 'active'
    loop
      perform app_private.credit_session(s.id, 'completed');
    end loop;
  end if;

  update public.goals
     set status = p_status, closed_from = v_from
   where id = p_goal and user_id = v_user
     and (status = 'active'
          or (v_now and status = 'achieved' and closed_from = v_today + 1));
  if not found then
    raise exception 'unknown goal' using errcode = '42501';
  end if;

  if v_now then
    perform app_private.defeat_boss(v_user, p_goal, v_today);
  end if;
  return v_from;
end $$;

revoke all on function app_private.exam_cleared(uuid, uuid, date) from public, anon, authenticated;
revoke all on function app_private.defeat_boss(uuid, uuid, date)  from public, anon, authenticated;
revoke all on function public.close_goal(uuid, text)              from public, anon;
grant execute on function public.close_goal(uuid, text)           to authenticated;
