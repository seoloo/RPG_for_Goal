-- Desktop-agent presence check, corrected.
--
-- Before: during any study session every registered desktop agent had to be
-- alive, and each missing agent cost -20 HP. Studying on the phone with the PC
-- switched off was punished, and two registered PCs doubled the penalty.
--
-- Now:
--   * only an agent that was alive when the session started (or came alive
--     during it) must stay alive; a PC that was already off is not checked;
--   * the penalty is charged once per session, however many agents vanish;
--   * penalties the old rule should not have given are refunded once, as a
--     'correction' event through apply_stat_event.

alter table public.stat_events drop constraint stat_events_reason_check;
alter table public.stat_events add constraint stat_events_reason_check check (reason in (
  'day_success', 'day_fail', 'distraction_in_session', 'distraction_before_quota',
  'signal_lost', 'agent_missing', 'death', 'boss_defeated', 'correction'));

-- true when the device pinged no earlier than the grace window before p_since,
-- i.e. it was running at p_since or came up afterwards. last_seen_at only moves
-- forward, so "false" is certain: the agent was off for the whole window.
create function app_private.agent_seen_since(p_device public.devices, p_since timestamptz)
returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_device.last_seen_at, p_device.created_at)
         >= p_since - make_interval(secs => app_private.b('agent_missing_after_seconds')::int)
$$;

create or replace function app_private.run_maintenance() returns void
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

  -- 2. a desktop agent that was running during a session must keep running,
  --    unless it reported a graceful OS shutdown. Charged once per session.
  for d in
    select distinct on (ss.id) ss.id as session_id, dv.id as device_id, ss.user_id, ss.started_at
      from public.study_sessions ss
      join public.devices dv on dv.user_id = ss.user_id
     where ss.status = 'active'
       and dv.platform in ('windows', 'macos')
       and dv.revoked_at is null
       and dv.went_offline_at is null
       and app_private.agent_seen_since(dv, ss.started_at)
       and coalesce(dv.last_seen_at, dv.created_at)
           < now() - make_interval(secs => app_private.b('agent_missing_after_seconds')::int)
       and not exists (select 1 from public.device_presence_violations v where v.session_id = ss.id)
     order by ss.id, dv.id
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

-- One-time refund of agent_missing penalties the corrected rule would not have
-- charged: every extra one per session, and all of them when no violating
-- agent had been running during the session.
do $$
declare
  v        record;
  v_refund int;
begin
  for v in
    select ss.id as session_id, ss.user_id, ss.started_at,
           (select count(*) from public.stat_events e
             where e.reason = 'agent_missing' and e.ref_id = ss.id)::int as charged,
           exists (select 1
                     from public.device_presence_violations pv
                     join public.devices dv on dv.id = pv.device_id
                    where pv.session_id = ss.id
                      and app_private.agent_seen_since(dv, ss.started_at)) as deserved
      from public.study_sessions ss
     where exists (select 1 from public.stat_events e
                    where e.reason = 'agent_missing' and e.ref_id = ss.id)
  loop
    v_refund := v.charged - case when v.deserved then 1 else 0 end;
    if v_refund > 0 then
      perform app_private.apply_stat_event(
        v.user_id, 0, v_refund * app_private.b('agent_missing_damage')::int, 'correction',
        v.session_id, app_private.local_day(v.user_id, v.started_at));
    end if;
  end loop;
end $$;
