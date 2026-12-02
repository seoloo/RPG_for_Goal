// Normal mode: distractions cost HP and are blocked only during a study session.
// Hard mode: also outside a session while today's quota is open.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'abababab-0000-0000-0000-0000000000ab';
await newUser(db, U);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = iso(await q1('select app_private.local_day($1, now())', [U]));
const tomorrow = iso(new Date(new Date(today).getTime() + 86400000));

const g = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [g]);
const pc = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const ev = (k, a, b) => ({ app_key: k, started_at: new Date(Date.now() - a * 60000).toISOString(), ended_at: new Date(Date.now() - b * 60000).toISOString() });
const report = (batch) => asUser(db, U, 'select public.report_activity($1, $2::jsonb) c', [pc, JSON.stringify(batch)]).then((r) => r.rows[0].c);
const hp = async () => q1('select hp from public.character_state where user_id = $1', [U]);
const mode = async () => (await asUser(db, U, 'select public.get_hard_mode() m')).rows[0].m;
const block = async () => (await asUser(db, U, 'select public.get_blocking_state() s')).rows[0].s.block;

check('default: normal mode', (await mode()).hard_mode_today === false);
const hp0 = await hp();
check('normal mode, no session: discord costs nothing', (await report([ev('win:discord.exe', 30, 20)])) === 0 && (await hp()) === hp0);
check('normal mode, no session: no block', (await block()) === false);

// on: applies today
check('on applies today', iso((await asUser(db, U, 'select public.set_hard_mode(true) f')).rows[0].f) === today);
check('hard mode: block before quota', (await block()) === true);
check('hard mode: charged 1/min outside a session', (await report([ev('win:discord.exe', 10, 5)])) === 5 && (await hp()) === hp0 - 5);

// off: only from tomorrow
check('off applies tomorrow', iso((await asUser(db, U, 'select public.set_hard_mode(false) f')).rows[0].f) === tomorrow);
const m = await mode();
check('still hard today, normal from tomorrow', m.hard_mode_today === true && m.hard_mode === false && iso(m.applies_from) === tomorrow, m);
check('still blocking today', (await block()) === true);
const offTomorrow = await q1('select app_private.hard_mode_on($1, $2::date)', [U, tomorrow]);
check('tomorrow: normal mode', offTomorrow === false);

// on again the same day keeps it on
await asUser(db, U, 'select public.set_hard_mode(true)');
check('on again: hard tomorrow too', (await q1('select app_private.hard_mode_on($1, $2::date)', [U, tomorrow])) === true);

// a session blocks and charges in either mode
await asUser(db, U, 'select public.set_hard_mode(false)');
await db.query('update public.profiles set hard_mode_changed_on = $2 where id = $1', [U, today]); // pretend tomorrow came
check('normal again', (await mode()).hard_mode_today === false);
await asUser(db, U, 'select public.start_session($1, $2)', [g, pc]);
await db.query(`update public.study_sessions set started_at = now() - interval '10 minutes' where user_id = $1 and status = 'active'`, [U]);
check('session: block in normal mode', (await block()) === true);
check('session: charged 2/min in normal mode', (await report([ev('web:youtube', 3, 1)])) === 4);

// clients cannot write the setting directly
const direct = await asUser(db, U, 'update public.profiles set hard_mode = false, hard_mode_changed_on = null').then((r) => r.rowCount ?? r.affectedRows ?? 0, (e) => e.code);
check('profiles not writable by the client', direct === 0 || direct === '42501', direct);
done();
