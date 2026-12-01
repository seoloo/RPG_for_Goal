-- One-time cleanup: activity recorded before 20261201150000 still names
-- non-distraction apps. Rename them to '<platform>:other' like new records.
-- These rows never cost HP (hp_charged = 0), so no game state changes.
-- Rows that would collide on (device_id, app_key, started_at) after renaming
-- are duplicates of the same moment and are removed first.

with renamed as (
  select a.id,
         split_part(a.app_key, ':', 1) || ':other' as new_key,
         a.device_id, a.started_at
    from public.activity_events a
   where a.category <> 'distraction'
     and a.app_key not like '%:other'
),
ranked as (
  select r.id,
         row_number() over (partition by r.device_id, r.new_key, r.started_at order by r.id) as n,
         exists (select 1 from public.activity_events b
                  where b.device_id = r.device_id and b.started_at = r.started_at
                    and b.app_key = r.new_key) as taken
    from renamed r
)
delete from public.activity_events a
 using ranked k
 where a.id = k.id and (k.taken or k.n > 1);

update public.activity_events
   set app_key = split_part(app_key, ':', 1) || ':other'
 where category <> 'distraction'
   and app_key not like '%:other';
