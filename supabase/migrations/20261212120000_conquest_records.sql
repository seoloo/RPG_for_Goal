-- Conquest records: every finished goal (achieved or given up) with what it
-- took. Read-only and built from data the game already keeps (sessions, day
-- settlements, the exam boss), so nothing new is stored and old goals show too.

-- Longest run of consecutive settled days on which the goal's promise was kept.
-- Days without a settlement (paused, no promise) neither count nor break a run.
create function app_private.goal_best_run(p_user uuid, p_goal uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(max(n), 0)::int
    from (
      select count(*) as n
        from (
          select d.success,
                 row_number() over (order by d.local_day)
                 - row_number() over (partition by d.success order by d.local_day) as grp
            from public.day_settlements d
           where d.user_id = p_user and d.goal_id = p_goal
        ) r
       where r.success
       group by r.grp
    ) runs
$$;

create function public.get_conquests() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_out   jsonb;
begin
  select coalesce(jsonb_agg(to_jsonb(x) order by x.last_day desc, x.title), '[]'::jsonb) into v_out
  from (
    select g.id as goal_id, g.title, g.status,
           app_private.local_day(v_user, g.created_at) as first_day,
           -- the last settled day, or the exam day for a goal finished on it (close_goal)
           greatest(g.closed_from - 1, gb.defeated_on) as last_day,
           -- still counted today: closed to leave from tomorrow
           g.closed_from > v_today as finishing,
           coalesce((select sum(s.credited_seconds) from public.study_sessions s
                      where s.user_id = v_user and s.goal_id = g.id), 0)::int / 60 as studied_minutes,
           (select count(*) from public.day_settlements d
             where d.user_id = v_user and d.goal_id = g.id)::int as settled_days,
           (select count(*) from public.day_settlements d
             where d.user_id = v_user and d.goal_id = g.id and d.success)::int as kept_days,
           app_private.goal_best_run(v_user, g.id) as best_run,
           case when gb.goal_id is null then null else jsonb_build_object(
             'status', case when gb.defeated_on is not null then 'defeated'
                            when gb.fled_on is not null then 'fled'
                            else 'active' end,
             'total_minutes', p.total_minutes,
             'deadline', p.deadline,
             'reward_xp', case when gb.defeated_on is not null then gb.reward_xp else 0 end,
             'reward_name', cd.name,
             'reward_rarity', cd.rarity) end as boss
      from public.goals g
      left join public.goal_bosses gb on gb.goal_id = g.id
      left join lateral app_private.boss_plan_for(
             g.id, coalesce(gb.defeated_on, gb.fled_on, g.closed_from - 1)) p on true
      left join public.collectible_defs cd on cd.id = gb.reward_collectible and gb.defeated_on is not null
     where g.user_id = v_user and g.closed_from is not null
  ) x;
  return v_out;
end $$;

revoke all on function app_private.goal_best_run(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_conquests()                from public, anon;
grant execute on function public.get_conquests()             to authenticated;
