import { setup, check, done } from './harness.mjs';

// Clients may only read tables and call public RPCs (AGENTS.md section 5).
const db = await setup();
const q = async (sql) => (await db.query(sql)).rows;

const writable = await q(`
  select c.relname || ':' || r.role || ':' || p.priv as hit
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join (values ('anon'), ('authenticated')) r(role)
    cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p(priv)
   where n.nspname = 'public' and c.relkind = 'r'
     and has_table_privilege(r.role, c.oid, p.priv)`);
check('no client write/truncate/trigger on public tables', writable.length === 0, writable.map((r) => r.hit));

const anonRead = await q(`
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'SELECT')`);
check('anon reads no table', anonRead.length === 0, anonRead.map((r) => r.relname));

const privateExec = await q(`
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app_private'
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`);
check('no client executes app_private', privateExec.length === 0, privateExec.map((r) => r.proname));

const anonExec = await q(`
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')`);
check('anon executes no public function', anonExec.length === 0, anonExec.map((r) => r.proname));

const noPath = await q(`
  select n.nspname || '.' || p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app_private') and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
check('every security definer pins search_path', noPath.length === 0, noPath.map((r) => r.f));

// a table added later starts closed
await db.query('create table public.later_table (id int)');
const later = await q(`select has_table_privilege('authenticated', 'public.later_table', 'TRUNCATE') t,
                              has_table_privilege('anon', 'public.later_table', 'INSERT') i`);
check('new tables start without client writes', !later[0].t && !later[0].i, later[0]);
done();
