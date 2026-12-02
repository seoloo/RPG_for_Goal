-- One-time undo of the out-of-session distraction penalties (and the deaths they
-- caused) charged before hard mode existed (20261202160000_hard_mode.sql).
--
-- Under the rule the player chose, normal mode never charges outside a study
-- session, so every 'distraction_before_quota' event so far was wrong. The player
-- asked for them to be erased, not offset: the events and the 'death' rows they
-- triggered (inserted in the same transaction, so with the same occurred_at) are
-- deleted and the character is recomputed from the remaining ledger.
--
-- Safety: the recomputation replays apply_stat_event's arithmetic. Before any
-- change, replaying the FULL ledger must reproduce the stored XP and HP exactly;
-- if it does not (state edited outside the ledger), the migration aborts and
-- nothing is changed. Streak: only a removed death zeroed it; if no settlement
-- happened since, it is rebuilt from the settled days.

create function app_private.tmp_replay(p_user uuid, p_skip bigint[])
returns table (xp bigint, hp int)
language plpgsql set search_path = '' as $$
declare
  e  record;
  x  bigint := 0;
  mx int := 100;
  h  int := 100;
begin
  for e in
    select s.reason, s.xp_delta, s.hp_delta from public.stat_events s
     where s.user_id = p_user and not (s.id = any (p_skip))
     order by s.occurred_at, s.id
  loop
    if e.reason = 'reset' then
      x := 0;
      mx := app_private.max_hp(1);
      h := mx;
    elsif e.reason = 'death' then
      x := greatest(0, x + e.xp_delta);
      mx := app_private.max_hp(app_private.level_for_xp(x));
      h := ceil(mx * app_private.b('revive_hp_ratio'))::int;
    else
      x := greatest(0, x + e.xp_delta);
      mx := app_private.max_hp(app_private.level_for_xp(x));
      h := least(mx, h + e.hp_delta);
    end if;
  end loop;
  return query select x, h;
end $$;

do $$
declare
  u        record;
  v_skip   bigint[];
  v_deaths int;
  v_first  timestamptz;
  v_full   record;
  v_new    record;
  s        public.character_state;
  v_streak int;
  d        record;
begin
  for u in select distinct e.user_id from public.stat_events e where e.reason = 'distraction_before_quota' loop
    select * into s from public.character_state where user_id = u.user_id for update;

    select array_agg(e.id), min(e.occurred_at) into v_skip, v_first
      from public.stat_events e
     where e.user_id = u.user_id
       and (e.reason = 'distraction_before_quota'
            or (e.reason = 'death' and exists (
                  select 1 from public.stat_events p
                   where p.user_id = e.user_id and p.reason = 'distraction_before_quota'
                     and p.occurred_at = e.occurred_at)));
    select count(*)::int into v_deaths from public.stat_events e
     where e.id = any (v_skip) and e.reason = 'death';

    select * into v_full from app_private.tmp_replay(u.user_id, '{}');
    if v_full.xp <> s.xp_total or v_full.hp <> s.hp then
      raise exception 'ledger replay mismatch for %: replay %/%, stored %/%',
        u.user_id, v_full.xp, v_full.hp, s.xp_total, s.hp;
    end if;

    select * into v_new from app_private.tmp_replay(u.user_id, v_skip);

    v_streak := s.streak;
    if v_deaths > 0 and not exists (
         select 1 from public.stat_events e
          where e.user_id = u.user_id and e.occurred_at > v_first
            and e.reason in ('day_success', 'day_fail', 'reset', 'death')
            and not (e.id = any (v_skip))) then
      -- trailing run of fully successful settled days
      v_streak := 0;
      for d in
        select ds.local_day, bool_and(ds.success) ok
          from public.day_settlements ds
         where ds.user_id = u.user_id
         group by ds.local_day
         order by ds.local_day desc
      loop
        exit when not d.ok;
        v_streak := v_streak + 1;
      end loop;
    end if;

    update public.activity_events a set hp_charged = 0
     where a.user_id = u.user_id and a.hp_charged > 0
       and not exists (select 1 from public.study_sessions ss
                        where ss.user_id = a.user_id and ss.started_at < a.ended_at
                          and coalesce(ss.ended_at, now()) > a.started_at);
    delete from public.stat_events e where e.id = any (v_skip);

    update public.character_state
       set xp_total = v_new.xp,
           level    = app_private.level_for_xp(v_new.xp),
           max_hp   = app_private.max_hp(app_private.level_for_xp(v_new.xp)),
           hp       = v_new.hp,
           deaths   = greatest(0, deaths - v_deaths),
           streak   = v_streak,
           updated_at = now()
     where user_id = u.user_id;
  end loop;
end $$;

drop function app_private.tmp_replay(uuid, bigint[]);
