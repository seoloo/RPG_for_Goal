-- Clients read through RLS, but the table-level SELECT privilege was never
-- granted to `authenticated` (this project does not auto-grant on new tables),
-- so every read failed with 42501 before RLS was even evaluated.
-- Each table below already has a "read own ..." (or public reference) policy,
-- so granting SELECT only exposes what those policies allow.
-- Not granted on purpose: device_presence_violations (no policy, server only).
-- Writes stay denied: INSERT/UPDATE/DELETE were revoked in the core schema and
-- clients write only through the RPCs.

grant select on
  public.profiles,
  public.character_state,
  public.stat_events,
  public.goals,
  public.daily_commitments,
  public.devices,
  public.study_sessions,
  public.app_rules,
  public.activity_events,
  public.day_settlements,
  public.user_collectibles,
  public.default_app_rules,
  public.collectible_defs
to authenticated;
