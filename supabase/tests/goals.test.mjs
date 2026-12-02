// Several goals: changing the daily time and closing a goal both wait for tomorrow.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'dddddddd-0000-0000-0000-00000000000d';
const P = 'eeeeeeee-0000-0000-0000-00000000000e';
await newUser(db, U);
await newUser(db, P);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = iso(await q1('select app_private.local_day($1, now())', [U]));
const tomorrow = iso(new Date(new Date(today).getTime() + 86400000));

const dev = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const goal = async (title) => (await asUser(db, U, `insert into public.goals (title) values ($1) returning id`, [title])).rows[0].id;
const linux = await goal('리눅스마스터 2급');
const toeic = await goal('토익스피킹');

// first commitment of a new goal applies today; a change applies tomorrow
check('new goal: today', iso((await asUser(db, U, 'select public.set_daily_commitment($1, 60) f', [linux])).rows[0].f) === today);
check('second goal: today', iso((await asUser(db, U, 'select public.set_daily_commitment($1, 60) f', [toeic])).rows[0].f) === today);
check('change: tomorrow', iso((await asUser(db, U, 'select public.set_daily_commitment($1, 30) f', [linux])).rows[0].f) === tomorrow);
const goalsToday = (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t.goals;
check('today keeps 60 + 60', goalsToday.length === 2 && goalsToday.every((x) => x.target_minutes === 60), goalsToday);
const commitments = (await asUser(db, U, 'select goal_id, effective_from, target_minutes from public.daily_commitments order by effective_from')).rows;
check('commitments readable by owner', commitments.length === 3, commitments);

// closing: tomorrow, and today can still be studied
check('close: tomorrow', iso((await asUser(db, U, `select public.close_goal($1, 'achieved') f`, [linux])).rows[0].f) === tomorrow);
const stillToday = (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t.goals.map((x) => x.goal_id);
check('closed goal still owed today', stillToday.includes(linux), stillToday);
const sid = await asUser(db, U, 'select public.start_session($1, $2) id', [linux, dev]).then((r) => r.rows[0].id, (e) => e.code);
check('closed goal can still be studied today', typeof sid === 'string' && sid.length > 10, sid);
await asUser(db, U, 'select public.end_session($1)', [sid]);

// no going back, no more changes
const again = await asUser(db, U, `select public.close_goal($1, 'archived')`, [linux]).then(() => 'ok', (e) => e.code);
check('closing twice refused', again === '42501', again);
const change = await asUser(db, U, 'select public.set_daily_commitment($1, 90)', [linux]).then(() => 'ok', (e) => e.code);
check('closed goal: time change refused', change === '42501', change);

// from tomorrow on the goal is gone: no settlement, no session
await db.query('update public.goals set closed_from = $2 where id = $1', [linux, today]);
const gone = await asUser(db, U, 'select public.start_session($1, $2)', [linux, dev]).then(() => 'ok', (e) => e.code);
check('after its last day: no session', gone === '42501', gone);
const left = (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t.goals.map((x) => x.goal_id);
check('after its last day: not owed', !left.includes(linux) && left.includes(toeic), left);

// someone else cannot close or change it
const foreign = await asUser(db, P, `select public.close_goal($1, 'archived')`, [toeic]).then(() => 'ok', (e) => e.code);
check("another user's goal refused", foreign === '42501', foreign);
done();
