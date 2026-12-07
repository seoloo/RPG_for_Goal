-- Desktop-agent presence could be dodged from any signed-in client
-- (security review 2026-12-07, docs/SECURITY.md):
--
--   * device_ping / report_activity for the PC could be sent from the phone or a
--     browser console: kill the agent, keep "pinging" it from elsewhere (or send
--     one p_os_shutdown = true), and agent_missing never fired.
--   * revoke_device took the PC out of the presence check at once, so revoking
--     it mid-session also avoided agent_missing.
--
-- Now:
--   * a desktop device is bound to the auth session (JWT session_id) of the
--     agent that registered or last spoke for it. When another session speaks
--     for it, the binding moves, but the agent it replaces counts as gone:
--     during a study session or a detox that is the agent_missing penalty at
--     once (still once per session / detox). Outside them it costs nothing,
--     so signing in again on the PC is free.
--   * revoking a desktop device that was running during the current session or
--     detox counts as the agent going missing in the same way.
-- Devices bound to no session yet (registered before this migration) bind on
-- their next ping without a penalty.

alter table public.devices add column agent_session text check (char_length(agent_session) <= 64);

-- Auth session of the caller's JWT; null when the token carries none.
create function app_private.current_auth_session() returns text
language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'session_id', '')
$$;

-- The desktop agent on p_device is gone now: charge what run_maintenance would
-- charge once the agent stayed silent, without waiting. Same conditions: only
-- an agent that was running at (or since) the start of the session / detox, not
-- after a graceful OS shutdown, once per session and once per detox.
create function app_private.charge_agent_gone(p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  dv public.devices;
  s  record;
  x  record;
begin
  select * into dv from public.devices where id = p_device;
  if not found or dv.platform not in ('windows', 'macos')
     or dv.revoked_at is not null or dv.went_offline_at is not null then
    return;
  end if;

  for s in
    select ss.id, ss.started_at from public.study_sessions ss
     where ss.user_id = dv.user_id and ss.status = 'active'
       and app_private.agent_seen_since(dv, ss.started_at)
       and not exists (select 1 from public.device_presence_violations v where v.session_id = ss.id)
  loop
    insert into public.device_presence_violations (session_id, device_id)
    values (s.id, dv.id)
    on conflict do nothing;
    if found then
      perform app_private.apply_stat_event(
        dv.user_id, 0, -app_private.b('agent_missing_damage')::int, 'agent_missing',
        s.id, app_private.local_day(dv.user_id, s.started_at));
    end if;
  end loop;

  -- not again for an agent the session rule just charged (as in run_maintenance 2b)
  for x in
    select d.id from public.detox_sessions d
     where d.user_id = dv.user_id and d.agent_missing_at is null
       and d.started_at <= now() and d.ends_at > now()
       and app_private.agent_seen_since(dv, d.started_at)
       and not exists (select 1 from public.device_presence_violations v
                        where v.device_id = dv.id and v.created_at >= d.started_at)
  loop
    update public.detox_sessions
       set agent_missing_at = now(), agent_missing_device_id = dv.id
     where id = x.id and agent_missing_at is null;
    if found then
      perform app_private.apply_stat_event(
        dv.user_id, 0, -app_private.b('agent_missing_damage')::int, 'agent_missing_detox',
        x.id, app_private.local_day(dv.user_id, now()));
    end if;
  end loop;
end $$;

-- Binds a desktop device to the calling auth session. A different session
-- speaking for an already bound device replaces its agent (charged above).
create function app_private.claim_agent(p_device public.devices) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_session text := app_private.current_auth_session();
begin
  if p_device.platform not in ('windows', 'macos') or v_session is null
     or p_device.agent_session is not distinct from v_session then
    return;
  end if;
  if p_device.agent_session is not null then
    perform app_private.charge_agent_gone(p_device.id);
  end if;
  update public.devices set agent_session = v_session where id = p_device.id;
end $$;

revoke all on function app_private.current_auth_session()           from public, anon, authenticated;
revoke all on function app_private.charge_agent_gone(uuid)           from public, anon, authenticated;
revoke all on function app_private.claim_agent(public.devices)       from public, anon, authenticated;

-- Same as 20261129000002, plus the binding of desktop devices.
create or replace function public.register_device(p_platform text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user(); v_id uuid;
begin
  if (select count(*) from public.devices where user_id = v_user and revoked_at is null) >= 10 then
    raise exception 'too many devices' using errcode = '54000';
  end if;
  insert into public.devices (user_id, platform, name, last_seen_at, agent_session)
  values (v_user, p_platform, p_name, now(),
          case when p_platform in ('windows', 'macos') then app_private.current_auth_session() end)
  returning id into v_id;
  return v_id;
end $$;

-- Same as 20261129000002, plus the revoked agent counting as gone.
create or replace function public.revoke_device(p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  if exists (select 1 from public.devices
              where id = p_device and user_id = v_user and revoked_at is null) then
    perform app_private.charge_agent_gone(p_device);
  end if;
  update public.devices set revoked_at = now(), ingest_token_hash = null
   where id = p_device and user_id = v_user;
end $$;

-- Same as 20261129000002, plus claim_agent before the device counts as alive.
create or replace function public.device_ping(p_device uuid, p_os_shutdown boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  perform app_private.claim_agent(app_private.owned_device(v_user, p_device));
  update public.devices
     set last_seen_at = now(),
         went_offline_at = case when p_os_shutdown then now() else null end
   where id = p_device;
end $$;

-- Same as 20261129000002, plus claim_agent before the device counts as alive.
create or replace function public.report_activity(p_device uuid, p_events jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  e       jsonb;
  v_total int := 0;
begin
  perform app_private.claim_agent(app_private.owned_device(v_user, p_device));
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 200 then
    raise exception 'invalid events payload' using errcode = '22023';
  end if;
  update public.devices set last_seen_at = now(), went_offline_at = null where id = p_device;

  for e in select * from jsonb_array_elements(p_events) loop
    v_total := v_total + app_private.record_activity(
      v_user, p_device, e ->> 'app_key',
      (e ->> 'started_at')::timestamptz, (e ->> 'ended_at')::timestamptz);
  end loop;
  return v_total;
end $$;
