// Achievements: badges from the server's own records, awarded once, read-only to clients.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'acacacac-0000-0000-0000-0000000000ac';
const O = 'adadadad-0000-0000-0000-0000000000ad';
await newUser(db, U);
await newUser(db, O);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = iso(await q1('select app_private.local_day($1, now())', [U]));
const dev = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const board = async (who = U) => (await asUser(db, who, 'select public.check_achievements() b')).rows[0].b;
const earned = (b) => b.filter((a) => a.earned_on !== null).map((a) => a.id).sort();
const fresh = (b) => b.filter((a) => a.new).map((a) => a.id).sort();

// nothing yet
let b = await board();
check('21 badges listed in order', b.length === 21 && b[0].id === 'kept_1', b.map((a) => a.id));
check('nothing earned at the start', earned(b).length === 0, earned(b));

const goal = async (title) => (await asUser(db, U, `insert into public.goals (title) values ($1) returning id`, [title])).rows[0].id;
const linux = await goal('리눅스마스터 2급');
const toeic = await goal('토익스피킹');
// settled days `ago` days back: [linux studied, toeic studied], target 60 each
const day = (ago, l, t) => db.query(
  `insert into public.day_settlements (goal_id, local_day, user_id, target_minutes, studied_minutes, success, xp_delta, hp_delta)
   values ($1, $3::date - $4::int, $5, 60, $6, $6 >= 60, 0, 0), ($2, $3::date - $4::int, $5, 60, $7, $7 >= 60, 0, 0)`,
  [linux, toeic, today, ago, U, l, t]);
// 9 days: kept 3 in a row, missed one (toeic short), then kept 4 in a row, then a day with 300 min on linux
await day(9, 60, 60); await day(8, 60, 60); await day(7, 60, 60);
await day(6, 60, 10);
await day(5, 60, 60); await day(4, 60, 60); await day(3, 60, 60); await day(2, 60, 60);
await day(1, 300, 60);
// 11 hours of study in sessions
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, now() - interval '3 days', now() - interval '3 days', now() - interval '3 days', 39600, 'completed')`, [U, linux, dev]);

b = await board();
const m = Object.fromEntries(b.map((a) => [a.metric, a.value]));
console.log(m);
check('kept days 8', m.kept_days === 8, m.kept_days);
check('best streak 5 (4 + the 300-min day)', m.best_streak === 5, m.best_streak);
check('best day 360 min', m.best_day_minutes === 360, m.best_day_minutes);
check('best day 300% of the promise', m.best_day_percent === 300, m.best_day_percent);
check('study 660 min', m.study_minutes === 660, m.study_minutes);
const want = ['day_4h', 'day_double', 'hours_10', 'kept_1', 'streak_3'];
check('earned the reached badges', JSON.stringify(earned(b)) === JSON.stringify(want), earned(b));
check('all of them new now', JSON.stringify(fresh(b)) === JSON.stringify(want), fresh(b));
const k1 = b.find((a) => a.id === 'kept_1');
check('earned today', k1.earned_on === today, k1);
check('not reached: progress shown', b.find((a) => a.id === 'streak_7').value === 5 && b.find((a) => a.id === 'streak_7').earned_on === null);

b = await board();
check('second check: nothing new, nothing lost', fresh(b).length === 0 && earned(b).length === want.length, fresh(b));

// boss defeated and goal achieved
await db.query(`insert into public.goal_bosses (goal_id, user_id, started_on, defeated_on, reward_xp) values ($1, $2, $3::date - 9, $3::date, 550)`, [linux, U, today]);
await db.query(`update public.goals set status = 'achieved', closed_from = $2::date where id = $1`, [linux, today]);
b = await board();
check('boss and conquest badges', JSON.stringify(fresh(b)) === JSON.stringify(['boss_1', 'goal_1']), fresh(b));

// a badge stays even if the metric later drops (level after a death)
await db.query('update public.character_state set level = 10 where user_id = $1', [U]);
check('level 10 badge', fresh(await board()).includes('level_10'));
await db.query('update public.character_state set level = 3 where user_id = $1', [U]);
check('kept after the level drops', earned(await board()).includes('level_10'));

// privacy and writes
check('other user earned nothing', earned(await board(O)).length === 0);
const others = (await asUser(db, O, 'select count(*)::int n from public.user_achievements')).rows[0].n;
check('other user cannot read my badges (RLS)', others === 0, others);
const mine = (await asUser(db, U, 'select count(*)::int n from public.user_achievements')).rows[0].n;
check('owner can read own badges', mine === 8, mine);
let threw = false;
try { await asUser(db, U, `insert into public.user_achievements (user_id, achievement_id, earned_on) values ($1, 'hours_1000', now()::date)`, [U]); } catch { threw = true; }
check('client cannot grant itself a badge', threw);
threw = false;
try { await asUser(db, U, `update public.achievement_defs set threshold = 1`); } catch { threw = true; }
check('client cannot change badge rules', threw);
threw = false;
try { await asUser(db, U, 'select app_private.achievement_metrics($1)', [U]); } catch { threw = true; }
check('client cannot call the private metrics', threw);
threw = false;
try { await db.exec('set role anon'); await db.query('select public.check_achievements()'); } catch { threw = true; } finally { await db.exec('reset role'); }
check('anon cannot check', threw);

done();
