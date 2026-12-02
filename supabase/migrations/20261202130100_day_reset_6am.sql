-- The game day now ends (and is settled) at 06:00 local time instead of 09:00.
--
-- Same switch mechanism as 20261130130000_day_reset_9am.sql: the running day keeps
-- its 09:00 end, the new hour applies from the next game day. Going earlier makes
-- that first day shorter (09:00 -> 06:00 next day, 21 hours), once. A harder day
-- is allowed to start right away; nothing here makes today easier.
--
-- local_day()/day_ends_at() keep one switch per player, so this replaces the
-- 04:00 -> 09:00 one. Moments before that older switch are now read with 09:00
-- instead of 04:00; only 04:00-09:00 times before 2026-12-01 would move a day,
-- and those days are settled already (the settlement keeps its own record).

alter table public.profiles alter column day_reset_hour set default 6;

-- local_day() is evaluated per row before the update, with the current settings.
update public.profiles p
   set prev_day_reset_hour  = p.day_reset_hour,
       day_reset_changed_on = app_private.local_day(p.id, now()) + 1,
       day_reset_hour       = 6
 where p.day_reset_hour <> 6;
