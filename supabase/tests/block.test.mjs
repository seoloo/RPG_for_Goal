import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'ffffffff-0000-0000-0000-000000000006';
await newUser(db, U);
const state = async () => (await asUser(db, U, 'select public.get_blocking_state() s')).rows[0].s;

let s = await state();
check('no goal: no block', s.block === false, s);
check('defaults include web:youtube', s.distraction_keys.includes('web:youtube'), s.distraction_keys);

const g = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [g]);
s = await state();
check('quota open: block', s.block === true, s);

// user loosens youtube -> applies tomorrow, so still a distraction today
await asUser(db, U, `select public.set_app_rule('web:youtube', 'neutral')`);
check('loosening waits until tomorrow', (await state()).distraction_keys.includes('web:youtube'));
// user tightens a custom app -> applies today
await asUser(db, U, `select public.set_app_rule('win:game.exe', 'distraction')`);
check('tightening applies today', (await state()).distraction_keys.includes('win:game.exe'));

// quota done -> free time, no block
const dev = (await db.query(`insert into public.devices (user_id, platform, name) values ($1, 'web', 'p') returning id`, [U])).rows[0].id;
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, now() - interval '61 minutes', now() - interval '1 minute', now() - interval '1 minute', 3600, 'completed')`, [U, g, dev]);
s = await state();
check('quota done, no session: no block', s.block === false, s);

// active session -> block even after quota
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id) values ($1, $2, $3)`, [U, g, dev]);
check('active session: block', (await state()).block === true);

let denied = false;
try {
  await db.exec(`set role anon;`);
  await db.query('select public.get_blocking_state()');
} catch {
  denied = true;
} finally {
  await db.exec('reset role;');
}
check('anon denied', denied);
done();
