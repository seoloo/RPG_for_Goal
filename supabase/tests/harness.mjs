// Applies the repo's migrations to an in-memory PGlite with Supabase stubs.
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Migrations live next to this folder: supabase/migrations. */
export const MIG = fileURLToPath(new URL('../migrations/', import.meta.url));

const STUBS = `
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
`;

/** Need pg_cron / pg_net / Vault, which PGlite does not have. */
const ALWAYS_SKIP = ['maintenance_cron', 'push_reminder_cron'];

/** `skip`: extra migration name fragments to leave out (a test may apply them itself). */
export async function setup({ skip = [] } = {}) {
  const db = new PGlite();
  await db.exec(STUBS);
  for (const f of readdirSync(MIG).sort()) {
    if ([...ALWAYS_SKIP, ...skip].some((s) => f.includes(s))) continue;
    try {
      await db.exec(readFileSync(join(MIG, f), 'utf8'));
    } catch (e) {
      throw new Error(`migration ${f} failed: ${e.message}`);
    }
  }
  return db;
}

export async function newUser(db, id, { createdDaysAgo = 30 } = {}) {
  await db.query('insert into auth.users (id) values ($1)', [id]);
  await db.query(`update public.profiles set created_at = now() - make_interval(days => $2) where id = $1`, [
    id,
    createdDaysAgo,
  ]);
}

/** Runs fn as an authenticated client (role + JWT sub). */
export async function asUser(db, id, sql, params = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${id}', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

let failures = 0;
export function check(name, cond, detail) {
  if (cond) console.log(`  ok   ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL ${name}`, detail ?? '');
  }
}
export function done() {
  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
}
