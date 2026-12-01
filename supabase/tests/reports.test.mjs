import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = '11111111-1111-1111-1111-111111111111';
await newUser(db, U);

// goal with a 60-minute commitment effective since 10 days ago
const g = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;
await db.query(`insert into public.daily_commitments (user_id, goal_id, effective_from, target_minutes)
  values ($1, $2, app_private.local_day($1, now()) - 10, 60)`, [U, g]);
const dev = (await db.query(`insert into public.devices (user_id, platform, name) values ($1, 'web', 'p') returning id`, [U])).rows[0].id;

// 25 minutes credited today
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, now() - interval '30 minutes', now() - interval '5 minutes', now() - interval '5 minutes', 1500, 'completed')`, [U, g, dev]);

const today = (await asUser(db, U, 'select public.get_today_status() as s')).rows[0].s;
console.log('today:', JSON.stringify(today));
check('today remaining = 35', today.remaining_minutes === 35, today);
check('slack = left - remaining', today.slack_minutes === today.minutes_left_in_day - 35);
check('minutes_left within a day', today.minutes_left_in_day > 0 && today.minutes_left_in_day <= 1440);

// distraction this week
await db.query(`insert into public.activity_events (user_id, device_id, app_key, category, started_at, ended_at, hp_charged)
  values ($1, $2, 'web:youtube', 'distraction', now() - interval '2 hours', now() - interval '110 minutes', 10)`, [U, dev]);

// settle past days (failures) and check report
await db.query('select app_private.settle_due_days()');
const rep = (await asUser(db, U, 'select public.get_weekly_report(0) as r')).rows[0].r;
console.log('report:', JSON.stringify(rep).slice(0, 600));
check('7 days', rep.days.length === 7);
check('top distraction youtube', rep.top_distractions[0]?.app_key === 'web:youtube', rep.top_distractions);
check('studied includes today 25', rep.total_studied_minutes >= 25);
const last = (await asUser(db, U, 'select public.get_weekly_report(1) as r')).rows[0].r;
// Settlement looks back 7 days (today-7 .. today-1); the commitment started 10 days ago.
// How many of those fall in this week vs last week depends on today's weekday.
const settled = (
  await db.query(
    `select count(*) filter (where g.d >= date_trunc('week', x.t)::date)::int as this_week,
            count(*) filter (where g.d <  date_trunc('week', x.t)::date)::int as last_week
       from (select app_private.local_day($1, now()) as t) x,
            generate_series(x.t - 7, x.t - 1, interval '1 day') as g(d)`,
    [U],
  )
).rows[0];
check('last week: only days inside the 7-day settle window fail', last.fail_days === settled.last_week, { got: last.fail_days, settled });
check('this week: settled days fail, today unsettled',
  rep.fail_days === settled.this_week && rep.days.some((d) => d.success === null), { got: rep.fail_days, settled });
check('last week hp lost > 0', last.hp_lost > 0, last.hp_lost);

let threw = false;
try { await asUser(db, U, 'select public.get_weekly_report(13)'); } catch { threw = true; }
check('rejects 13 weeks ago', threw);

// anon cannot call
threw = false;
try { await db.exec('set role anon'); await db.query('select public.get_today_status()'); } catch { threw = true; } finally { await db.exec('reset role'); }
check('anon denied', threw);
done();
