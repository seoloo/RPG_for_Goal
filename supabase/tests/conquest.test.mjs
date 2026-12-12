// Conquest records: finished goals with their study time, kept days and boss.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'c0c0c0c0-0000-0000-0000-0000000000c0';
const O = 'c1c1c1c1-0000-0000-0000-0000000000c1';
await newUser(db, U);
await newUser(db, O);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = iso(await q1('select app_private.local_day($1, now())', [U]));
const plus = (n) => iso(new Date(new Date(today).getTime() + n * 86400000));
const dev = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const conquests = async (who = U) => (await asUser(db, who, 'select public.get_conquests() c')).rows[0].c;

const goal = async (title) => {
  const id = (await asUser(db, U, `insert into public.goals (title) values ($1) returning id`, [title])).rows[0].id;
  await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [id]);
  return id;
};
// settled days, oldest first: true = promise kept
const settle = (id, days) =>
  Promise.all(days.map((ok, i) => db.query(
    `insert into public.day_settlements (goal_id, local_day, user_id, target_minutes, studied_minutes, success, xp_delta, hp_delta)
     values ($1, $2::date - $3::int, $4, 60, $5, $6, 0, 0)`, [id, today, days.length - i, U, ok ? 60 : 10, ok])));

// open goals are not records
const linux = await goal('리눅스마스터 2급');
check('no records while every goal is open', (await conquests()).length === 0);

// Linux: boss with an exam today, 11h studied, kept 4 of 6 days (best run 3).
await asUser(db, U, 'select public.set_boss_plan($1, $2, 10)', [linux, plus(30)]);
await db.query(`update public.goal_bosses set started_on = $2::date - 6 where goal_id = $1`, [linux, today]);
await db.query(`update public.boss_plans set effective_from = $2::date - 6, deadline = $2::date where goal_id = $1`, [linux, today]);
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, now() - interval '3 days', now() - interval '3 days', now() - interval '3 days', 39600, 'completed')`, [U, linux, dev]);
await settle(linux, [true, false, true, true, true, false]);
await asUser(db, U, `select public.close_goal($1, 'achieved')`, [linux]);

// Toeic: given up, no boss, closes tomorrow.
const toeic = await goal('토익스피킹');
await settle(toeic, [true, true]);
await asUser(db, U, `select public.close_goal($1, 'archived')`, [toeic]);

const list = await conquests();
console.log(JSON.stringify(list));
const l = list.find((c) => c.goal_id === linux);
const t = list.find((c) => c.goal_id === toeic);
check('two records', list.length === 2, list.length);
check('newest last day first, then title', list[0].goal_id === linux, list.map((c) => c.title));
check('linux achieved, last day is the exam day it ended on', l.status === 'achieved' && l.last_day === today, l);
check('linux not finishing (left today)', l.finishing === false, l);
check('linux studied 660 min', l.studied_minutes === 660, l.studied_minutes);
check('linux kept 4 of 6', l.kept_days === 4 && l.settled_days === 6, l);
check('linux best run 3', l.best_run === 3, l.best_run);
check('linux boss defeated with reward', l.boss?.status === 'defeated' && l.boss.reward_xp === 400 && l.boss.total_minutes === 600, l.boss);
check('linux boss collectible named', typeof l.boss.reward_name === 'string' && ['epic', 'legendary'].includes(l.boss.reward_rarity), l.boss);
check('toeic archived, still finishing today', t.status === 'archived' && t.finishing === true && t.last_day === today, t);
check('toeic has no boss', t.boss === null, t);
check('toeic best run 2', t.best_run === 2, t.best_run);

// privacy
check('other user sees nothing', (await conquests(O)).length === 0);
let threw = false;
try { await db.exec('set role anon'); await db.query('select public.get_conquests()'); } catch { threw = true; } finally { await db.exec('reset role'); }
check('anon cannot call', threw);
threw = false;
try { await asUser(db, U, 'select app_private.goal_best_run($1, $2)', [U, linux]); } catch { threw = true; }
check('client cannot call the private helper', threw);

done();
