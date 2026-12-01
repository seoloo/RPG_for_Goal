-- get_stat_history(): every XP/HP change with the reason behind it, so the player
-- can see exactly why HP was lost.

-- Recent stat events, newest first, each with a `detail` object:
--   distraction_*  { app_key, minutes, started_at }
--   signal_lost    { goal_title, minutes, capped }
--   agent_missing  { device_name, goal_title }
--   day_fail/day_success { goal_title, target_minutes, studied_minutes }
--   boss_defeated  { goal_title }
-- Distraction events carry no ref id; record_activity inserts the activity row
-- and its stat event in the same transaction (same now()) and in the same
-- order, so the k-th charged activity of a transaction belongs to the k-th
-- distraction event of that transaction.
create function public.get_stat_history(p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_limit int  := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_out   jsonb;
begin
  with ev as (
    select e.*,
           row_number() over (partition by e.occurred_at,
                                (e.reason in ('distraction_in_session', 'distraction_before_quota'))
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
             when ev.reason in ('distraction_in_session', 'distraction_before_quota') then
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

revoke all on function public.get_stat_history(int) from public, anon;
grant execute on function public.get_stat_history(int) to authenticated;
