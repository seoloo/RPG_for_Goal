// Reading mode (20261207230000_reading_mode.sql): goal-free reading pays XP per
// full 10-minute block up to 18 blocks a day, never runs beside a study session,
// and a distraction while reading costs HP like one while studying.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'eaeaeaea-0000-0000-0000-0000000000e1';
const O = 'eaeaeaea-0000-0000-0000-0000000000e2';
await newUser(db, U);
await newUser(db, O);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const call = (u, sql, p = []) => asUser(db, u, sql, p).then((r) => Object.values(r.rows[0])[0]);
const tryCall = (u, sql, p = []) => asUser(db, u, sql, p).then(() => null, (e) => e.code);

const phone = await call(U, `select public.register_device('ios', 'phone')`);
const pc = await call(U, `select public.register_device('windows', 'PC')`);
const goal = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
const xp = () => q1('select xp_total from public.character_state where user_id = $1', [U]);
const hp = () => q1('select hp from public.character_state where user_id = $1', [U]);
const paid = () => q1(`select count(*)::int from public.stat_events where user_id = $1 and reason = 'reading'`, [U]);
/** Puts the running reading at `seconds` credited, last heartbeat `ago` seconds back. */
const at = (id, seconds, ago) =>
  db.query(`update public.reading_sessions set credited_seconds = $2, last_heartbeat_at = now() - make_interval(secs => $3)
             where id = $1`, [id, seconds, ago]);

// --- start: one at a time
const started = await call(U, 'select public.start_reading($1)', [phone]);
const id = started.session?.id;
check('start returns the running reading', !!id && started.session.credited_seconds === 0 && started.today_blocks === 0, started);
check('a second start is refused', (await tryCall(U, 'select public.start_reading($1)', [phone])) === '55000');
check('studying is refused while reading', (await tryCall(U, 'select public.start_session($1, $2)', [goal, phone])) === '55000');
check('another user cannot beat it', (await tryCall(O, 'select public.reading_heartbeat($1)', [id])) === '42501');

// --- credit and pay per full block
const xp0 = await xp();
await at(id, 550, 60);
const beat = await call(U, 'select public.reading_heartbeat($1)', [id]);
check('heartbeat credits the gap', beat.session.credited_seconds === 610, beat);
check('a full 10 minutes pays 15 XP', (await xp()) - xp0 === 15 && beat.today_blocks === 1, beat);
await at(id, 650, 60);
await call(U, 'select public.reading_heartbeat($1)', [id]);
check('no pay inside the next block', (await paid()) === 1);

// --- a gap over 3 minutes is not credited
await at(id, 700, 400);
const gap = await call(U, 'select public.reading_heartbeat($1)', [id]);
check('a long gap is not credited', gap.session.credited_seconds === 700, gap);

// --- daily cap: 18 blocks
await at(id, 18 * 600 + 500, 120);
await call(U, 'select public.reading_heartbeat($1)', [id]);
check('paid up to 18 blocks a day', (await paid()) === 18);
await at(id, 30 * 600, 60);
await call(U, 'select public.reading_heartbeat($1)', [id]);
check('nothing past the cap', (await paid()) === 18 && (await xp()) - xp0 === 18 * 15);

// --- a distraction while reading costs HP like one while studying
await db.query(`update public.reading_sessions set started_at = now() - interval '2 hours' where id = $1`, [id]);
const hp0 = await hp();
const ev = (k, a, b) => ({ app_key: k, started_at: new Date(Date.now() - a * 60000).toISOString(), ended_at: new Date(Date.now() - b * 60000).toISOString() });
const charged = await call(U, 'select public.report_activity($1, $2::jsonb)', [pc, JSON.stringify([ev('win:discord.exe', 3, 1)])]);
check('distraction while reading: -2 a minute', charged === 4 && hp0 - (await hp()) === 4, charged);

// --- end
const ended = await call(U, 'select public.end_reading($1)', [id]);
check('end closes it', ended.session === null && (await q1('select status from public.reading_sessions where id = $1', [id])) === 'completed', ended);
check('heartbeat after the end: gone', (await tryCall(U, 'select public.reading_heartbeat($1)', [id])) === 'P0002');
check('today keeps the total', ended.today_seconds >= 30 * 600 && ended.today_blocks === 18, ended);

// --- studying blocks reading; a stale reading ends on its own
const sess = await call(U, 'select public.start_session($1, $2)', [goal, phone]);
check('reading is refused while studying', (await tryCall(U, 'select public.start_reading($1)', [phone])) === '55000');
await call(U, 'select public.end_session($1)', [sess]);
const again = (await call(U, 'select public.start_reading($1)', [phone])).session.id;
await at(again, 120, 1200);
const st = await call(U, 'select public.get_reading()');
check('a reading left for 20 minutes is closed', st.session === null && (await q1('select status from public.reading_sessions where id = $1', [again])) === 'completed', st);
check('so studying can start again', (await tryCall(U, 'select public.start_session($1, $2)', [goal, phone])) === null);

// --- privacy
const theirs = await call(O, 'select count(*)::int from public.reading_sessions');
check('readings of others are invisible', theirs === 0, theirs);
done();
