-- Every 5 minutes: claim due quota reminders and hand them to the
-- send-quota-reminders Edge Function through pg_net.
--
-- No service-role key is involved anywhere:
--   * The database picks the recipients and puts them in the request body, so
--     the Edge Function needs no database access at all.
--   * The call is authenticated by a shared secret (header x-cron-secret) kept
--     in Supabase Vault here and in the function's secrets there. Nothing is
--     hard-coded in SQL. Until both Vault secrets exist the job does nothing.
--   * The function answers with the endpoints the push service reported gone
--     (404/410). pg_net stores that response; the next run reads it and
--     deletes those subscriptions.
--
-- One-time setup (dashboard SQL editor, values never committed):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'rpg_project_url');
--   select vault.create_secret('<random secret>', 'push_cron_secret');
-- and `supabase secrets set PUSH_CRON_SECRET=<same random secret>`.

create extension if not exists pg_net;

-- pg_net request ids whose responses have not been processed yet.
create table app_private.push_dispatches (
  request_id  bigint primary key,
  created_at  timestamptz not null default now()
);
alter table app_private.push_dispatches enable row level security;
revoke all on app_private.push_dispatches from public, anon, authenticated;

create function app_private.dispatch_quota_reminders()
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_url      text;
  v_secret   text;
  v_payload  jsonb;
  v_request  bigint;
  r          record;
begin
  -- 1. responses of earlier runs: forget subscriptions the push service rejected
  for r in
    select d.request_id, h.status_code, h.content
      from app_private.push_dispatches d
      join net._http_response h on h.id = d.request_id
  loop
    if r.status_code = 200 and r.content is not null then
      begin
        perform app_private.forget_push_endpoints(array(
          select jsonb_array_elements_text(r.content::jsonb -> 'gone')));
      exception when others then
        null; -- malformed body: nothing to clean up
      end;
    end if;
    delete from app_private.push_dispatches where request_id = r.request_id;
  end loop;
  -- pg_net keeps responses for a few hours; give up on very old requests.
  delete from app_private.push_dispatches where created_at < now() - interval '1 day';

  -- 2. not configured yet: do not claim anything (claimed days are not retried)
  select s.decrypted_secret into v_url
    from vault.decrypted_secrets s where s.name = 'rpg_project_url';
  select s.decrypted_secret into v_secret
    from vault.decrypted_secrets s where s.name = 'push_cron_secret';
  if v_url is null or v_secret is null or v_secret = '' then
    return;
  end if;

  -- 3. claim and send
  select jsonb_agg(jsonb_build_object(
           'endpoint', c.endpoint,
           'p256dh', c.p256dh,
           'auth', c.auth,
           'remaining_minutes', c.remaining_minutes))
    into v_payload
    from app_private.claim_quota_reminders() c;

  if v_payload is null then
    return;
  end if;

  v_request := net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/send-quota-reminders',
    body := jsonb_build_object('reminders', v_payload),
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', v_secret),
    timeout_milliseconds := 15000);

  insert into app_private.push_dispatches (request_id) values (v_request);
end $$;

revoke all on function app_private.dispatch_quota_reminders() from public, anon, authenticated;

select cron.schedule(
  'rpg-push-reminders',
  '*/5 * * * *',
  $$select app_private.dispatch_quota_reminders()$$
);
