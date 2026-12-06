import { setup, newUser, asUser, check, done } from './harness.mjs';

// A lost signal (locked screen / other app) is not credited and costs no HP.
const db = await setup();
const U = '99999999-0000-0000-0000-000000000011';
await newUser(db, U);
const g = (await asUser(db, U, `insert into public.goals (title) values ('금융도메인') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [g]);
const dev = (await asUser(db, U, `select public.register_device('ios', 'iPhone') id`)).rows[0].id;

const hp = async () => (await db.query('select hp from public.character_state where user_id = $1', [U])).rows[0].hp;
const before = await hp();

// 20 minutes in, last heartbeat 12 minutes ago, 8 minutes already credited
const s = (await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, credited_seconds)
  values ($1, $2, $3, now() - interval '20 minutes', now() - interval '12 minutes', 480) returning id`, [U, g, dev])).rows[0].id;
const credited = (await asUser(db, U, 'select public.session_heartbeat($1) c', [s])).rows[0].c;

check('gap not credited', credited === 480, credited);
check('no HP lost', (await hp()) === before, { before, after: await hp() });
const rows = (await db.query(`select count(*)::int n from public.stat_events where user_id = $1 and reason = 'signal_lost'`, [U])).rows[0].n;
check('no signal_lost event', rows === 0, rows);
const status = (await db.query('select status from public.study_sessions where id = $1', [s])).rows[0].status;
check('session keeps going', status === 'active', status);

// a short gap is still credited
await db.query(`update public.study_sessions set last_heartbeat_at = now() - interval '60 seconds' where id = $1`, [s]);
const after = (await asUser(db, U, 'select public.session_heartbeat($1) c', [s])).rows[0].c;
check('short gap credited', after >= 480 + 59 && after <= 480 + 61, after);

// a distraction during the session is still charged
const t = Date.now(); // one clock read: two could make it 2 min + 1 ms, which rounds up to 3 min
const ev = { app_key: 'ios:youtube', started_at: new Date(t - 3 * 60000).toISOString(), ended_at: new Date(t - 60000).toISOString() };
const charged = (await asUser(db, U, 'select public.report_activity($1, $2::jsonb) c', [dev, JSON.stringify([ev])])).rows[0].c;
check('distraction in session still -2/min', charged === 4, charged);
done();
