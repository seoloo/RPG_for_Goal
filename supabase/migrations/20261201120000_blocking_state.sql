-- Read-only state for the desktop agent's distraction blocker.
--
-- The blocker minimizes a distraction window on the PC exactly when the server
-- would charge HP for it (docs/GAME_DESIGN.md ch.3): during a study session, or
-- while today's quota is still open. After the quota is done it stays quiet
-- (free time). Classification is the server's: today's user override first,
-- then the defaults, same as app_private.classify.
--
-- { block: boolean, distraction_keys: text[] }
create function public.get_blocking_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user  uuid := app_private.require_user();
  v_today date := app_private.local_day(v_user, now());
  v_block boolean;
  v_keys  text[];
begin
  v_block := exists (select 1 from public.study_sessions s
                      where s.user_id = v_user and s.status = 'active')
             or app_private.quota_open(v_user, v_today);

  select coalesce(array_agg(k.app_key order by k.app_key), '{}') into v_keys
    from (select d.app_key from public.default_app_rules d
          union
          select r.app_key from public.app_rules r where r.user_id = v_user) k
   where app_private.classify(v_user, k.app_key, v_today) = 'distraction';

  return jsonb_build_object('block', v_block, 'distraction_keys', to_jsonb(v_keys));
end $$;

revoke all on function public.get_blocking_state() from public, anon;
grant execute on function public.get_blocking_state() to authenticated;
