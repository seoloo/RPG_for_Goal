// Digital detox: a goal-free pledge. Cannot end early, only extend; distractions
// inside it cost HP even in free time; the PC blocks; study videos are YouTube.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'dededede-0000-0000-0000-0000000000de';
await newUser(db, U);
const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = iso(await q1('select app_private.local_day($1, now())', [U]));

const pc = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const ev = (k, a, b) => ({ app_key: k, started_at: new Date(Date.now() - a * 60000).toISOString(), ended_at: new Date(Date.now() - b * 60000).toISOString() });
const report = (batch) => asUser(db, U, 'select public.report_activity($1, $2::jsonb) c', [pc, JSON.stringify(batch)]).then((r) => r.rows[0].c);
const hp = async () => q1('select hp from public.character_state where user_id = $1', [U]);
const state = async () => (await asUser(db, U, 'select public.get_blocking_state() s')).rows[0].s;
const detox = async () => (await asUser(db, U, 'select public.get_detox() d')).rows[0].d;
const call = (sql, p = []) => asUser(db, U, sql, p).then((r) => r.rows[0], (e) => ({ code: e.code }));
const minutesLeft = (d) => Math.round((new Date(d.ends_at) - new Date(d.started_at)) / 60000);
// Moves the running detox so it started `min` minutes ago; returns that start (ms).
const back = async (min) => {
  const at = Date.now() - min * 60000;
  await db.query(`update public.detox_sessions set ends_at = $2::timestamptz + (ends_at - started_at),
                         started_at = $2::timestamptz where user_id = $1`, [U, new Date(at).toISOString()]);
  return at;
};
const evAt = (k, from, to) => ({ app_key: k, started_at: new Date(from).toISOString(), ended_at: new Date(to).toISOString() });

// --- nothing running: free, no block (no goal, so this is free time)
const hp0 = await hp();
check('no detox: get_detox is null', (await detox()) === null);
check('no detox: no block', (await state()).block === false);
check('no detox: discord costs nothing', (await report([ev('win:discord.exe', 30, 25)])) === 0 && (await hp()) === hp0);

// --- length checks
for (const bad of [0, 45, 1470, -30, null]) {
  check(`start ${bad} refused`, (await call('select public.start_detox($1)', [bad])).code === '22023');
}

// --- start
const started = (await call('select public.start_detox(60) d')).d;
check('start 60: ends an hour later', minutesLeft(started) === 60, started);
check('start again while running: refused', (await call('select public.start_detox(30)')).code === '55000');
check('no way to end or shorten', (await q1(`select count(*)::int from pg_proc where proname ~ '^(end|stop|cancel|shorten)_detox$'`)) === 0);

// --- extend: stricter, so at once; at most 24 hours in all
check('extend 30', minutesLeft((await call('select public.extend_detox(30) d')).d) === 90);
check('extend past 24h refused', (await call('select public.extend_detox(1380)')).code === '22023');
check('extend to exactly 24h', minutesLeft((await call('select public.extend_detox(1350) d')).d) === 1440);
check('extend by 45 refused', (await call('select public.extend_detox(45)')).code === '22023');

// --- blocking: on, with the end time, and no study keywords
await db.query(`insert into public.study_keywords (user_id, keyword, added_on) values ($1, 'adsp', $2)`, [U, today]);
let st = await state();
check('detox: block in free time', st.block === true && st.detox_ends_at !== null, st);
check('detox: no study keywords for the PC', st.study_keywords.length === 0, st);

// --- charging: only the minutes inside the detox, 2/min
const t0 = await back(10); // the detox started 10 minutes ago
const hp1 = await hp();
const MIN = 60000;
check('discord from 5 min before to 5 min after the start: -10',
  (await report([evAt('win:discord.exe', t0 - 5 * MIN, t0 + 5 * MIN)])) === 10 && (await hp()) === hp1 - 10);
check('study video in detox: plain YouTube, -4', (await report([ev('web:youtube-study', 3, 1)])) === 4);
const yt = await q1(`select app_key from public.activity_events where user_id = $1 order by id desc limit 1`, [U]);
check('stored as web:youtube', yt === 'web:youtube', yt);
check('study app not charged', (await report([ev('win:code.exe', 3, 1)])) === 0);
const d1 = await detox();
check('get_detox counts the HP lost', d1.hp_lost === 14, d1);
const hist = (await asUser(db, U, 'select public.get_stat_history(10) h')).rows[0].h;
const inDetox = hist.filter((e) => e.reason === 'distraction_in_detox');
check('history: two detox charges with app keys', inDetox.length === 2 && inDetox.every((e) => e.detail?.app_key), inDetox);

// --- minutes are rounded, not rounded up: the PC sends ~61s segments
const s0 = Date.now() - 8 * MIN;
check('61s segment: one minute, -2', (await report([evAt('win:discord.exe', s0, s0 + 61000)])) === 2);
check('20s peek: still one minute, -2', (await report([evAt('win:discord.exe', s0 + 2 * MIN, s0 + 2 * MIN + 20000)])) === 2);
check('100s segment: two minutes, -4', (await report([evAt('win:discord.exe', s0 + 3 * MIN, s0 + 3 * MIN + 100000)])) === 4);
const h61 = (await asUser(db, U, 'select public.get_stat_history(1) h')).rows[0].h[0];
check('history shows the charged minutes', h61.detail?.minutes === 2 && h61.hp_delta === -4, h61);

// --- inside a study session the session rule charges, once
const g = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at)
                values ($1, $2, $3, now() - interval '5 minutes', now())`, [U, g, pc]);
const n0 = await q1('select count(*)::int from public.stat_events where user_id = $1', [U]);
check('session + detox: charged once', (await report([ev('win:discord.exe', 2, 1)])) === 2);
const last = (await db.query('select reason from public.stat_events where user_id = $1 order by id desc limit 1', [U])).rows[0].reason;
const n1 = await q1('select count(*)::int from public.stat_events where user_id = $1', [U]);
check('as distraction_in_session', n1 === n0 + 1 && last === 'distraction_in_session', { n0, n1, last });
await db.query(`update public.study_sessions set status = 'completed', ended_at = now() - interval '30 seconds' where user_id = $1`, [U]);

// --- PC agent killed during the detox: -20 once
await db.query(`update public.devices set last_seen_at = now() - interval '8 minutes', went_offline_at = null where id = $1`, [pc]);
const hp2 = await hp();
await db.query('select app_private.run_maintenance()');
await db.query('select app_private.run_maintenance()');
const miss = (await db.query(`select count(*)::int n, coalesce(sum(hp_delta), 0)::int s from public.stat_events
                               where user_id = $1 and reason = 'agent_missing_detox'`, [U])).rows[0];
check('agent killed: -20 once', miss.n === 1 && miss.s === -20 && (await hp()) === hp2 - 20, miss);
const missHist = (await asUser(db, U, 'select public.get_stat_history(5) h')).rows[0].h.find((e) => e.reason === 'agent_missing_detox');
check('history names the PC', missHist?.detail?.device_name === 'PC', missHist);
check('hp_lost includes it', (await detox()).hp_lost === 42);

// --- weekly summary
const wk = (await asUser(db, U, 'select public.get_detox_week(0) w')).rows[0].w;
check('week: one detox, 42 HP', wk.count === 1 && wk.hp_lost === 42 && wk.minutes >= 10, wk);
check('week: bad arg refused', (await call('select public.get_detox_week(13)')).code === '22023');

// --- a refund ('correction' on the detox) counts against what it cost, never below 0
const dxId = (await detox()).id;
await db.query(`insert into public.stat_events (user_id, xp_delta, hp_delta, reason, ref_id, local_day)
                values ($1, 0, 40, 'correction', $2, $3)`, [U, dxId, today]);
check('correction lowers hp_lost', (await detox()).hp_lost === 2);
await db.query(`insert into public.stat_events (user_id, xp_delta, hp_delta, reason, ref_id, local_day)
                values ($1, 0, 10, 'correction', $2, $3)`, [U, dxId, today]);
check('hp_lost never negative', (await detox()).hp_lost === 0);

// --- clients cannot touch the row
const direct = await asUser(db, U, `update public.detox_sessions set ends_at = now()`).then((r) => r.affectedRows ?? 0, (e) => e.code);
check('detox_sessions not writable by the client', direct === 0 || direct === '42501', direct);
const ins = await asUser(db, U, `insert into public.detox_sessions (user_id, ends_at) values ($1, now() + interval '1 minute')`, [U]).then(() => 'ok', (e) => e.code);
check('detox_sessions not insertable by the client', ins === '42501', ins);

// --- after the end: free again, a new one can start
await db.query(`update public.detox_sessions set ends_at = now() - interval '1 minute' where user_id = $1`, [U]);
st = await state();
check('ended: no block, keywords back', st.block === false && st.detox_ends_at === null && st.study_keywords.length === 1, st);
check('ended: get_detox null', (await detox()) === null);
check('ended: discord free again', (await report([ev('win:discord.exe', 0.5, 0.1)])) === 0);
check('ended: start again', minutesLeft((await call('select public.start_detox(30) d')).d) === 30);

// --- other users see nothing
const O = 'dededede-0000-0000-0000-0000000000df';
await newUser(db, O);
check('other user: no rows', (await asUser(db, O, 'select count(*)::int n from public.detox_sessions')).rows[0].n === 0);
check('other user: no detox', (await asUser(db, O, 'select public.get_detox() d')).rows[0].d === null);
done();
