import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = '22222222-2222-2222-2222-222222222222';
// fixed local clock times (noon), so keep the real day-end hour
await newUser(db, U, { createdDaysAgo: 3, realResetHour: true });
const g = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;
await db.query(`insert into public.daily_commitments (user_id, goal_id, effective_from, target_minutes)
  values ($1, $2, app_private.local_day($1, now()) - 2, 60)`, [U, g]);
const dev = (await db.query(`insert into public.devices (user_id, platform, name) values ($1, 'web', 'p') returning id`, [U])).rows[0].id;

// Yesterday (game day = today-1): a 2h session starting at noon local, distraction in block 3.
const start = (await db.query(`select ((app_private.local_day($1, now()) - 1)::timestamp + interval '12 hours') at time zone 'Asia/Seoul' as t`, [U])).rows[0].t;
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, $4, $4::timestamptz + interval '2 hours', $4::timestamptz + interval '2 hours', 7200, 'completed')`, [U, g, dev, start]);
await db.query(`insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at)
  values ($1, $2, 'web:youtube', 'distraction', $3::timestamptz + interval '65 minutes', $3::timestamptz + interval '70 minutes')`, [U, dev, start]);

const combo = (await db.query(`select app_private.combo_bonus_xp($1, $2, app_private.local_day($1, now()) - 1) as c`, [U, g])).rows[0].c;
check('combo [T,T,F,T] = 10', combo === 10, combo);

await db.query('select app_private.settle_due_days()');
const s = (await db.query(`select * from public.day_settlements where goal_id = $1 order by local_day`, [g])).rows;
console.log(s.map((r) => ({ day: r.local_day, ok: r.success, xp: r.xp_delta, combo: r.combo_xp })));
const y = s.find((r) => r.success);
const dayXp = (await db.query(`select xp_delta from public.stat_events where user_id = $1 and reason = 'day_success'`, [U])).rows;
check('yesterday success with 220 + 2*50 overtime + 10 combo', dayXp.length === 1 && dayXp[0].xp_delta === 330, dayXp);
check('combo stored', y?.combo_xp === 10);
const f = s.find((r) => !r.success);
check('day before: failed, no combo', f && f.combo_xp === 0, f);

const c = (await db.query('select * from public.character_state where user_id = $1', [U])).rows[0];
check('xp total 330', Number(c.xp_total) === 330, c);
check('streak 1 after fail then success', c.streak === 1, c.streak);
done();
