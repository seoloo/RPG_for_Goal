-- The game day now ends (and is settled) at 09:00 local time instead of 04:00.
--
-- Rule-changing settings never touch the running day. The day in progress when
-- this migration runs keeps its old end; the new hour applies from the next
-- game day. That transition day therefore starts at the old hour and ends at
-- the new one (04:00 -> 09:00 next day, 29 hours), once.
--
--   game day < day_reset_changed_on  : starts and ends at prev_day_reset_hour
--   game day = day_reset_changed_on  : starts at prev hour, ends at day_reset_hour
--   game day > day_reset_changed_on  : starts and ends at day_reset_hour

alter table public.profiles
  add column prev_day_reset_hour  smallint check (prev_day_reset_hour between 0 and 23),
  add column day_reset_changed_on date,
  add constraint profiles_day_reset_switch_check
    check ((prev_day_reset_hour is null) = (day_reset_changed_on is null));

alter table public.profiles alter column day_reset_hour set default 9;

-- Game day of a moment for a user.
create or replace function app_private.local_day(p_user uuid, p_at timestamptz) returns date
language sql stable set search_path = '' as $$
  select case
    when p.day_reset_changed_on is null
      or ((p_at at time zone p.timezone) - make_interval(hours => p.prev_day_reset_hour))::date
         < p.day_reset_changed_on
    then ((p_at at time zone p.timezone)
           - make_interval(hours => coalesce(p.prev_day_reset_hour, p.day_reset_hour)))::date
    else greatest(
           ((p_at at time zone p.timezone) - make_interval(hours => p.day_reset_hour))::date,
           p.day_reset_changed_on)
  end
  from public.profiles p
  where p.id = p_user
$$;

-- Moment a game day ends (= the next day starts) for a user.
create or replace function app_private.day_ends_at(p_user uuid, p_day date) returns timestamptz
language sql stable set search_path = '' as $$
  select ((p_day + 1)::timestamp + make_interval(hours =>
           case when p.day_reset_changed_on is not null and p_day + 1 <= p.day_reset_changed_on
                then p.prev_day_reset_hour
                else p.day_reset_hour end)) at time zone p.timezone
  from public.profiles p
  where p.id = p_user
$$;

-- Schedule the switch for every existing player, effective from their next game day.
-- local_day() is evaluated per row before the update, with the old hour.
update public.profiles p
   set prev_day_reset_hour  = p.day_reset_hour,
       day_reset_changed_on = app_private.local_day(p.id, now()) + 1,
       day_reset_hour       = 9
 where p.day_reset_hour <> 9;
