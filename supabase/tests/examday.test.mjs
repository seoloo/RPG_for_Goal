// Exam day: an achieved goal whose boss hours are filled leaves today at once.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'ebebebeb-0000-0000-0000-0000000000eb';
await newUser(db, U);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = iso(await q1('select app_private.local_day($1, now())', [U]));
const plus = (n) => iso(new Date(new Date(today).getTime() + n * 86400000));

const dev = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const goal = async (title) => {
  const id = (await asUser(db, U, `insert into public.goals (title) values ($1) returning id`, [title])).rows[0].id;
  await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [id]);
  await asUser(db, U, 'select public.set_boss_plan($1, $2, 10)', [id, plus(30)]);
  // the boss was summoned days ago and its exam date is `deadline`
  await db.query(`update public.goal_bosses set started_on = $2::date - 5 where goal_id = $1`, [id, today]);
  await db.query(`update public.boss_plans set effective_from = $2::date - 5, deadline = $3::date where goal_id = $1`, [id, today, today]);
  return id;
};
const study = (id, hours) =>
  db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
    values ($1, $2, $3, now() - interval '3 days', now() - interval '3 days', now() - interval '3 days', $4, 'completed')`, [U, id, dev, hours * 3600]);
const close = async (id, status) => iso((await asUser(db, U, 'select public.close_goal($1, $2) f', [id, status])).rows[0].f);
const todayGoals = async () => (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t.goals.map((x) => x.goal_id);
const boss = async (id) => (await asUser(db, U, 'select public.get_boss_status() s')).rows[0].s.find((b) => b.goal_id === id);
const xp = () => q1('select xp_total::int from public.character_state where user_id = $1', [U]);

// 1. Exam today, hours filled: finished today, boss falls now, paid once.
const linux = await goal('리눅스마스터 2급');
await study(linux, 11);
const running = (await asUser(db, U, 'select public.start_session($1, $2) id', [linux, dev])).rows[0].id;
const xp0 = await xp();
check('exam day + hours filled: closes today', (await close(linux, 'achieved')) === today);
check('left today\'s quota', !(await todayGoals()).includes(linux));
let b = await boss(linux);
check('boss defeated today', b.status === 'defeated' && b.reward_xp === 400, b);
check('reward paid', (await xp()) - xp0 === 400, (await xp()) - xp0);
const s = (await db.query('select status from public.study_sessions where id = $1', [running])).rows[0];
check('running session ended', s.status === 'completed', s);
const again = await asUser(db, U, 'select public.start_session($1, $2) id', [linux, dev]).then(() => 'ok', (e) => e.code);
check('cannot study it anymore', again === '42501', again);
await db.query('select app_private.check_bosses($1, $2::date)', [U, today]);
const paid = await q1(`select count(*)::int from public.stat_events where user_id = $1 and reason = 'boss_defeated'`, [U]);
check('settlement does not pay again', paid === 1, paid);
const twice = await asUser(db, U, `select public.close_goal($1, 'achieved')`, [linux]).then(() => 'ok', (e) => e.code);
check('a finished goal cannot be closed again', twice === '42501', twice);

// 2. Exam today, hours short: tomorrow as before (the boss flees in the settlement).
const toeic = await goal('토익스피킹');
await study(toeic, 3);
check('hours short: closes tomorrow', (await close(toeic, 'achieved')) === plus(1));
check('still owed today', (await todayGoals()).includes(toeic));

// 3. Hours filled but the exam is ahead: tomorrow as before.
const invest = await goal('투자자산운용사');
await db.query(`update public.boss_plans set deadline = $2::date where goal_id = $1`, [invest, plus(10)]);
await study(invest, 11);
check('exam ahead: closes tomorrow', (await close(invest, 'achieved')) === plus(1));
check('boss still standing', (await boss(invest)).status === 'active');

// 4. Giving up never leaves today.
const quit = await goal('정보처리기사');
await study(quit, 11);
check('archived: tomorrow even on exam day', (await close(quit, 'archived')) === plus(1));
check('archived boss not defeated', (await boss(quit)).status === 'active');

// 5. Already closing tomorrow as achieved, then exam day comes with hours filled: moves to today.
const sql = await goal('SQLD');
await db.query(`update public.boss_plans set deadline = $2::date where goal_id = $1`, [sql, plus(1)]);
await study(sql, 11);
check('closed before the exam: tomorrow', (await close(sql, 'achieved')) === plus(1));
await db.query(`update public.boss_plans set deadline = $2::date where goal_id = $1`, [sql, today]);
check('on the exam day it can finish today', (await close(sql, 'achieved')) === today);
check('moved goal leaves today', !(await todayGoals()).includes(sql));
b = await boss(sql);
check('moved goal boss defeated', b.status === 'defeated', b);

// 6. Today's settlement ignores the goals that left today.
await db.query('select app_private.settle_user_day($1, $2::date)', [U, today]);
const rows = (await db.query('select goal_id from public.day_settlements where user_id = $1 and local_day = $2::date', [U, today])).rows.map((r) => r.goal_id);
check('settled without the finished goals', !rows.includes(linux) && !rows.includes(sql) && rows.includes(toeic), rows);

done();
