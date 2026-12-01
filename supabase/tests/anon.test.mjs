import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MIG, setup, newUser, check, done } from './harness.mjs';

const FIX = join(MIG, '20261201160000_anonymize_old_activity.sql');
const db = await setup({ skip: ['anonymize_old_activity'] });
const U = '77777777-0000-0000-0000-000000000007';
await newUser(db, U);
const dev = (await db.query(`insert into public.devices (user_id, platform, name) values ($1, 'windows', 'pc') returning id`, [U])).rows[0].id;
const ins = (key, cat, startMin, charged = 0) =>
  db.query(`insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at, hp_charged)
    values ($1, $2, $3, $4, timestamptz '2026-12-01 12:00+09' - make_interval(mins => $5), timestamptz '2026-12-01 12:00+09' - make_interval(mins => $5) + interval '1 minute', $6)`,
    [U, dev, key, cat, startMin, charged]);
// old-style rows
await ins('win:kakaotalk.exe', 'neutral', 30);
await ins('win:bank.exe', 'neutral', 30);          // same moment as kakaotalk -> collides after rename
await ins('win:other', 'neutral', 20);
await ins('win:code.exe', 'neutral', 20);           // collides with existing win:other
await ins('web:other', 'neutral', 10);
await ins('web:youtube', 'distraction', 5, 2);
await ins('win:notepad.exe', 'study', 3);

await db.exec(readFileSync(FIX, 'utf8'));
const rows = (await db.query('select app_key, category, hp_charged from public.activity_events order by started_at', [])).rows;
console.log(rows);
check('no non-distraction names left', !rows.some((r) => r.category !== 'distraction' && !r.app_key.endsWith(':other')));
check('distraction kept', rows.some((r) => r.app_key === 'web:youtube' && r.hp_charged === 2));
check('collisions removed, 5 rows left', rows.length === 5, rows.length);
done();
