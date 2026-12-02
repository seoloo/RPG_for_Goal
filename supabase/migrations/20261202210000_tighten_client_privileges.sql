-- Security check (2026-12-02). Clients only read their own rows and call public
-- RPCs, so no other table privilege is needed:
--   * study_keywords kept TRUNCATE for authenticated (TRUNCATE skips RLS). The
--     table rule in AGENTS.md now names truncate too.
--   * REFERENCES / TRIGGER from the platform defaults are removed everywhere.
--   * app_private.agent_seen_since kept the default PUBLIC execute.
-- Default privileges are tightened too, so a table or private function added
-- later starts closed even if a migration forgets a revoke.

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- Every private function, so no single one can be missed.
revoke all on all functions in schema app_private from public, anon, authenticated;

alter default privileges in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;
alter default privileges in schema app_private revoke execute on functions from public;
