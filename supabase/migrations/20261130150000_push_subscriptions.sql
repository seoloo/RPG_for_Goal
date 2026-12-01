-- Web Push subscriptions and the "1 hour left" quota reminder.
--
-- A reminder is due when today's slack (minutes left in the game day minus
-- minutes still owed, the same number get_today_status() shows) first drops to
-- 60 or below. At most one reminder per user and game day.
--
-- Negative slack is NOT reminded: the day can no longer be won, so "1 hour
-- left" would be false and the message would only nag. Slack normally passes
-- through 0..60 on its way down (it falls 1/min while not studying and stays
-- flat while studying), so this only skips days that were already lost when a
-- subscription appeared or after a long cron outage.
--
-- Clients register / remove subscriptions through the RPCs below. Picking who
-- is due happens in app_private and is called only by the cron dispatcher
-- (see 20261130150100_push_reminder_cron.sql).

-- -----------------------------------------------------------------------------
-- tables
-- -----------------------------------------------------------------------------
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  -- Push service URL. Only well-known push services are accepted so the sender
  -- cannot be pointed at arbitrary hosts.
  endpoint    text not null unique check (
                char_length(endpoint) <= 1024
                and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  -- Browser keys for payload encryption (RFC 8291), base64url.
  p256dh      text not null check (p256dh ~ '^[A-Za-z0-9_+/-]{87}=?$'),
  auth        text not null check (auth ~ '^[A-Za-z0-9_+/-]{22}(==)?$'),
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- One row per user and game day a reminder went out (claimed before sending).
create table public.quota_reminders_sent (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  local_day      date not null,
  slack_minutes  int not null,
  sent_at        timestamptz not null default now(),
  primary key (user_id, local_day)
);

alter table public.push_subscriptions   enable row level security;
alter table public.quota_reminders_sent enable row level security;

create policy "read own push subscriptions" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own quota reminders" on public.quota_reminders_sent
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.push_subscriptions, public.quota_reminders_sent from anon;
revoke insert, update, delete, truncate on public.push_subscriptions, public.quota_reminders_sent from authenticated;
grant select on public.push_subscriptions, public.quota_reminders_sent to authenticated;

-- -----------------------------------------------------------------------------
-- client RPCs
-- -----------------------------------------------------------------------------
-- Registers (or refreshes) this browser's subscription for the signed-in user.
-- The same endpoint moves to whoever registers it last (account switch on one
-- device). A user keeps at most 10 subscriptions; the oldest are dropped.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  if p_endpoint is null
     or char_length(p_endpoint) > 1024
     or p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
     or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_+/-]{87}=?$'
     or p_auth is null or p_auth !~ '^[A-Za-z0-9_+/-]{22}(==)?$' then
    raise exception 'invalid push subscription' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (v_user, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        created_at = now();

  delete from public.push_subscriptions s
   where s.user_id = v_user
     and s.id not in (select k.id from public.push_subscriptions k
                       where k.user_id = v_user
                       order by k.created_at desc
                       limit 10);
end $$;

-- Removes this browser's subscription. Returns false when it was not registered.
create function public.delete_push_subscription(p_endpoint text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app_private.require_user();
begin
  delete from public.push_subscriptions s
   where s.user_id = v_user and s.endpoint = p_endpoint;
  return found;
end $$;

-- -----------------------------------------------------------------------------
-- internal: who gets a reminder now
-- -----------------------------------------------------------------------------
-- Claims today's reminder for every due user (so overlapping runs cannot send
-- twice) and returns one row per subscription to deliver to.
-- Slack is computed exactly like public.get_today_status().
create function app_private.claim_quota_reminders()
returns table (user_id uuid, local_day date, remaining_minutes int, slack_minutes int,
               endpoint text, p256dh text, auth text)
language sql volatile security definer set search_path = '' as $$
  with subscribed as (
    select distinct s.user_id from public.push_subscriptions s
  ),
  today as (
    select u.user_id, app_private.local_day(u.user_id, now()) as day
      from subscribed u
  ),
  status as (
    select t.user_id, t.day,
           greatest(0, floor(extract(epoch from (app_private.day_ends_at(t.user_id, t.day) - now())) / 60))::int
             as left_minutes,
           (select coalesce(sum(greatest(0, gp.target_minutes - gp.studied_minutes)), 0)::int
              from app_private.goal_progress(t.user_id, t.day) gp) as remaining
      from today t
  ),
  claimed as (
    insert into public.quota_reminders_sent (user_id, local_day, slack_minutes)
    select st.user_id, st.day, st.left_minutes - st.remaining
      from status st
     where st.remaining > 0
       and st.left_minutes - st.remaining between 0 and 60
    on conflict do nothing
    returning quota_reminders_sent.user_id, quota_reminders_sent.local_day, quota_reminders_sent.slack_minutes
  )
  select c.user_id, c.local_day, st.remaining, c.slack_minutes, s.endpoint, s.p256dh, s.auth
    from claimed c
    join status st on st.user_id = c.user_id
    join public.push_subscriptions s on s.user_id = c.user_id
$$;

-- Drops subscriptions the push service reported as gone (HTTP 404/410).
create function app_private.forget_push_endpoints(p_endpoints text[])
returns int
language sql volatile security definer set search_path = '' as $$
  with gone as (
    delete from public.push_subscriptions s
     where s.endpoint = any (p_endpoints)
    returning 1
  )
  select count(*)::int from gone
$$;

revoke all on function app_private.claim_quota_reminders()        from public, anon, authenticated;
revoke all on function app_private.forget_push_endpoints(text[])  from public, anon, authenticated;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
revoke all on function public.delete_push_subscription(text)           from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text)           to authenticated;
