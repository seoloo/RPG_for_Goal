import { setup, newUser, asUser, check, done } from './harness.mjs';

// Overtime XP has no daily cap: 6 hours past a 1-hour promise pays 12 blocks.
const db = await setup();
const U = '55555555-5555-5555-5555-555555555555';
await newUser(db, U, { createdDaysAgo: 3, realResetHour: true });
const g = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
await db.query(`insert into public.daily_commitments (user_id, goal_id, effective_from, target_minutes)
  values ($1, $2, app_private.local_day($1, now()) - 1, 60)`, [U, g]);
const dev = (await db.query(`insert into public.devices (user_id, platform, name) values ($1, 'web', 'p') returning id`, [U])).rows[0].id;
const start = (await db.query(`select ((app_private.local_day($1, now()) - 1)::timestamp + interval '10 hours') at time zone 'Asia/Seoul' as t`, [U])).rows[0].t;
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, $4, $4::timestamptz + interval '7 hours', $4::timestamptz + interval '7 hours', 25200, 'completed')`, [U, g, dev, start]);

await db.query('select app_private.settle_due_days()');
const xp = (await db.query(`select xp_delta from public.stat_events where user_id = $1 and reason = 'day_success'`, [U])).rows;
const combo = (await db.query(`select coalesce(sum(combo_xp), 0)::int as c from public.day_settlements where user_id = $1`, [U])).rows[0].c;
check('7h on a 1h promise: 220 + 12 * 50 overtime (+ combo)', xp.length === 1 && xp[0].xp_delta === 220 + 12 * 50 + combo, { xp, combo });
done();
