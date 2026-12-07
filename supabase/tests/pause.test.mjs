// Pausing a goal starts and ends on the next game day (20261207180000_goal_pause.sql),
// optionally up to a last day (20261207220000_pause_until.sql).
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = '9a9a9a9a-0000-0000-0000-000000000001';
const O = '9a9a9a9a-0000-0000-0000-000000000002';
await newUser(db, U, { createdDaysAgo: 5 });
await newUser(db, O);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const call = async (u, sql, p = []) => Object.values((await asUser(db, u, sql, p)).rows[0])[0];
const tryCall = (u, sql, p = []) => asUser(db, u, sql, p).then(() => null, (e) => e.code);

const today = await q1('select app_private.local_day($1, now())::text', [U]);
const day = (n) => q1('select ($1::date + $2::int)::text', [today, n]);
const g = (await asUser(db, U, `insert into public.goals (title) values ('금융 도메인') returning id`)).rows[0].id;
const k = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;
for (const goal of [g, k]) {
  await db.query(`insert into public.daily_commitments (user_id, goal_id, effective_from, target_minutes)
    values ($1, $2, $3::date - 3, 60)`, [U, goal, today]);
}
const target = (goal, d) => q1('select app_private.target_minutes_for($1, $2::date)', [goal, d]);
const todayGoals = async () => (await call(U, 'select public.get_today_status()')).goals.map((x) => x.goal_id);

// --- pausing starts tomorrow: today's promise stays
const from = await call(U, 'select public.pause_goal($1)::text', [g]);
check('pause starts tomorrow', from === (await day(1)), from);
check("today's promise stays", (await target(g, today)) === 60 && (await todayGoals()).includes(g));
check('nothing owed from tomorrow', (await target(g, await day(1))) === null);
check('cannot pause twice', (await tryCall(U, 'select public.pause_goal($1)', [g])) === '55000');

// --- resuming before it starts cancels it
const back = await call(U, 'select public.resume_goal($1)::text', [g]);
check('resume before the start cancels the pause', back === today && (await target(g, await day(1))) === 60, back);
check('nothing to resume now', (await tryCall(U, 'select public.resume_goal($1)', [g])) === '55000');

// --- a pause that began yesterday: yesterday not settled for that goal, today not in the list
await db.query('insert into public.goal_pauses (user_id, goal_id, from_day) values ($1, $2, $3::date - 1)', [U, g, today]);
await db.query('select app_private.settle_due_days()');
const settled = (await db.query('select goal_id from public.day_settlements where user_id = $1 and local_day = $2::date - 1', [U, today])).rows.map((r) => r.goal_id);
check('paused goal not settled, the other one is', !settled.includes(g) && settled.includes(k), settled);
check('paused goal not in today\'s list', !(await todayGoals()).includes(g));

// --- resuming a running pause counts again from tomorrow
const again = await call(U, 'select public.resume_goal($1)::text', [g]);
check('resume counts again from tomorrow', again === (await day(1)), again);
check('still paused today', (await target(g, today)) === null && !(await todayGoals()).includes(g));
check('owed again tomorrow', (await target(g, await day(1))) === 60);

// --- pausing again the same day keeps it paused (no gap, no stacked rows)
await call(U, 'select public.pause_goal($1)', [g]);
const open = (await db.query('select count(*)::int n from public.goal_pauses where goal_id = $1 and until_day is null', [g])).rows[0].n;
check('paused again without a gap', open === 1 && (await target(g, await day(1))) === null, open);

// --- a pause with a last day comes back on its own (20261207220000_pause_until.sql)
const m = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
await db.query(`insert into public.daily_commitments (user_id, goal_id, effective_from, target_minutes)
  values ($1, $2, $3::date - 3, 60)`, [U, m, today]);
const pauseTo = (goal, last) => call(U, 'select public.pause_goal($1, $2::date)::text', [goal, last]);
const tryPauseTo = (goal, last) => tryCall(U, 'select public.pause_goal($1, $2::date)', [goal, last]);
check('a last day before today is refused', (await tryPauseTo(m, await day(-1))) === '22023');
check('a last day of today is refused for a new pause', (await tryPauseTo(m, today)) === '22023');
check('a last day over a year ahead is refused', (await tryPauseTo(m, await day(400))) === '22023');
const mFrom = await pauseTo(m, await day(5));
check('pause with a last day starts tomorrow', mFrom === (await day(1)), mFrom);
check("today's promise stays", (await target(m, today)) === 60);
check('rests through the last day', (await target(m, await day(1))) === null && (await target(m, await day(5))) === null);
check('counts again the day after', (await target(m, await day(6))) === 60);
check('a running pause with an end can be resumed early', (await call(U, 'select public.resume_goal($1)::text', [m])) === today);
check('cancelled: owed tomorrow again', (await target(m, await day(1))) === 60);

// moving the end of a pause: later, earlier, open-ended
await pauseTo(m, await day(3));
await pauseTo(m, await day(8));
check('a later end extends it', (await target(m, await day(8))) === null && (await target(m, await day(9))) === 60);
await pauseTo(m, await day(2));
check('an earlier end shortens it', (await target(m, await day(2))) === null && (await target(m, await day(3))) === 60);
await call(U, 'select public.pause_goal($1)', [m]);
check('no last day makes it open-ended', (await target(m, await day(30))) === null);
check('one pause row for it', (await q1('select count(*)::int from public.goal_pauses where goal_id = $1', [m])) === 1);

// a running pause (began yesterday) gets a last day: never pauses today's promise away or back
await db.query('delete from public.goal_pauses where goal_id = $1', [m]);
await db.query('insert into public.goal_pauses (user_id, goal_id, from_day) values ($1, $2, $3::date - 1)', [U, m, today]);
await pauseTo(m, today);
check('a last day of today ends a running pause from tomorrow', (await target(m, today)) === null && (await target(m, await day(1))) === 60);
check('a running pause cannot end before today', (await tryPauseTo(m, await day(-1))) === '22023');

// --- only the owner, only open goals
check("another user cannot pause it", (await tryCall(O, 'select public.pause_goal($1)', [k])) === '42501');
check("another user cannot set a last day", (await tryCall(O, 'select public.pause_goal($1, $2::date)', [m, today])) === '42501');
check("another user cannot resume it", (await tryCall(O, 'select public.resume_goal($1)', [g])) === '55000');
await call(U, `select public.close_goal($1, 'archived')`, [k]);
check('a closed goal cannot be paused', (await tryCall(U, 'select public.pause_goal($1)', [k])) === '42501');
const theirs = (await asUser(db, O, 'select count(*)::int n from public.goal_pauses')).rows[0].n;
check("pauses of others are invisible", theirs === 0, theirs);
done();
