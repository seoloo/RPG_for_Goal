// Runs every *.test.mjs here, each in its own process (each builds its own
// in-memory database from supabase/migrations). Exits non-zero if any fails.
//
//   pnpm test:db            all tests
//   pnpm test:db boss       only files whose name contains "boss"
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('.', import.meta.url));
const filter = process.argv[2] ?? '';
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.test.mjs') && f.includes(filter))
  .sort();

const failed = [];
for (const f of files) {
  console.log(`\n▶ ${f}`);
  const r = spawnSync(process.execPath, [join(dir, f)], { stdio: 'inherit' });
  if (r.status !== 0) failed.push(f);
}

console.log(`\n${files.length - failed.length}/${files.length} DB test files passed`);
if (failed.length) {
  console.log(`failed: ${failed.join(', ')}`);
  process.exit(1);
}
