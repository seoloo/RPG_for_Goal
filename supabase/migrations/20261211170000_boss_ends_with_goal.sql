-- Reaching the planned hours no longer ends the exam boss: the exam is still
-- ahead and the study goes on. The boss falls only when the player finishes the
-- goal as achieved; the settlement of that last day judges it and pays. A boss
-- whose hours are not filled by the exam date still flees.
create or replace function app_private.check_bosses(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b       record;
  v_plan  public.boss_plans;
  v_dmg   int;
  v_xp    int;
  v_item  text;
begin
  for b in
    select gb.goal_id, gb.started_on, gb.reward_xp,
           (g.status = 'achieved' and g.closed_from = p_day + 1) is true as finishing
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

    if v_dmg < v_plan.total_minutes then
      if p_day >= v_plan.deadline then
        update public.goal_bosses set fled_on = p_day where goal_id = b.goal_id;
      end if;
    elsif b.finishing then
      -- a boss brought back below was already paid for: never pay twice
      if b.reward_xp > 0 then
        update public.goal_bosses set defeated_on = p_day where goal_id = b.goal_id;
      else
        v_xp   := app_private.boss_reward_xp(v_plan.total_minutes);
        v_item := app_private.roll_collectible_from(p_user, array['epic', 'legendary']);
        update public.goal_bosses
           set defeated_on = p_day, reward_xp = v_xp, reward_collectible = v_item
         where goal_id = b.goal_id;
        perform app_private.apply_stat_event(p_user, v_xp, 0, 'boss_defeated', b.goal_id, p_day);
      end if;
    end if;
  end loop;
end $$;

-- Same as 20261129235000, but a boss with its hours filled never rages (it can
-- now stand past the exam date).
create or replace function public.get_boss_status() returns jsonb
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
             and app_private.boss_damage_minutes(v_user, gb.goal_id, gb.started_on, v_today) < p.total_minutes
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

-- Bosses beaten under the old rule while their goal is still running stand up
-- again. reward_xp stays, which marks the reward as already paid.
update public.goal_bosses gb
   set defeated_on = null
  from public.goals g
 where g.id = gb.goal_id and g.status = 'active' and gb.defeated_on is not null;
