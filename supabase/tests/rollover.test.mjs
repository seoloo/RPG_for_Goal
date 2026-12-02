// A study session running across the end of a game day is split there.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'cccccccc-0000-0000-0000-00000000000c';
await newUser(db, U);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];

const g = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;
const dev = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const today = await q1('select app_private.local_day($1, now())::text', [U]);
const yesterday = await q1('select ($1::date - 1)::text', [today]);
// 60-minute commitment that already applied yesterday
await db.query(`insert into public.daily_commitments (user_id, goal_id, target_minutes, effective_from) values ($1, $2, 60, $3)`, [U, g, yesterday]);
const B = await q1('select app_private.day_ends_at($1, $2::date)', [U, yesterday]); // yesterday's end = today's start

// started 50 min before the day end, heartbeats 5 min past it: 55 min credited in total
const sid = (await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, credited_seconds)
  values ($1, $2, $3, $4::timestamptz - interval '50 minutes', $4::timestamptz + interval '5 minutes', 3300) returning id`, [U, g, dev, B])).rows[0].id;

await db.query('select app_private.settle_due_days()');

const rows = (await db.query(`select id, status, started_at, ended_at, credited_seconds from public.study_sessions where user_id = $1 order by started_at`, [U])).rows;
check('split into two rows', rows.length === 2, rows);
const [before, after] = rows;
check('finished part: completed, ends at the day end, 50 min', before.status === 'completed' && before.ended_at.getTime() === B.getTime() && before.credited_seconds === 3000, before);
check('running part keeps its id, starts at the day end, 5 min', after.id === sid && after.status === 'active' && after.started_at.getTime() === B.getTime() && after.credited_seconds === 300, after);

const st = (await db.query('select success, studied_minutes from public.day_settlements where user_id = $1 and local_day = $2', [U, yesterday])).rows[0];
check('yesterday settled right away with its 50 minutes (not waiting for the session)', st?.studied_minutes === 50 && st.success === false, st);
const todayStudied = (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t.goals[0].studied_minutes;
check('the 5 minutes after the day end count for today', todayStudied === 5, todayStudied);

// the app keeps beating the same id and it keeps crediting today
await db.query(`update public.study_sessions set last_heartbeat_at = now() - interval '30 seconds' where id = $1`, [sid]);
const credited = await asUser(db, U, 'select public.session_heartbeat($1) c', [sid]).then((r) => r.rows[0].c, (e) => e.code);
check('heartbeat on the same id still works', typeof credited === 'number' && credited >= 300 + 29, credited);
done();
