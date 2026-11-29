-- Runs stale-session cleanup, desktop-agent presence checks and day settlement
-- every 5 minutes. Settlement is idempotent, so overlapping runs are harmless.
create extension if not exists pg_cron;

select cron.schedule(
  'rpg-maintenance',
  '*/5 * * * *',
  $$select app_private.run_maintenance()$$
);
