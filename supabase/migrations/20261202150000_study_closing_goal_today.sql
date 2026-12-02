-- A goal closed today (passed / gave up) is still settled today: closed_from is
-- tomorrow (close_goal). Starting a session only accepted status 'active', so the
-- moment a goal was closed its last day could no longer be studied and was a sure
-- fail. A study session may now start for any goal that still counts that day.
-- Same as 20261129000002 otherwise.
create or replace function public.start_session(p_goal uuid, p_device uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date;
  v_id    uuid;
begin
  perform app_private.owned_device(v_user, p_device);
  v_today := app_private.local_day(v_user, now());
  if not exists (select 1 from public.goals
                  where id = p_goal and user_id = v_user
                    and (closed_from is null or v_today < closed_from)) then
    raise exception 'unknown goal' using errcode = '42501';
  end if;
  insert into public.study_sessions (user_id, goal_id, device_id)
  values (v_user, p_goal, p_device)
  returning id into v_id; -- unique index rejects a second active session
  return v_id;
end $$;

revoke all on function public.start_session(uuid, uuid) from public, anon;
grant execute on function public.start_session(uuid, uuid) to authenticated;
