import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = '99999999-0000-0000-0000-000000000009';
const O = '88888888-0000-0000-0000-000000000008';
await newUser(db, U);
await newUser(db, O);
const g = (await asUser(db, U, `insert into public.goals (title) values ('리눅스마스터') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [g]);
const dev = (await asUser(db, U, `select public.register_device('windows', 'My PC') id`)).rows[0].id;
await asUser(db, U, 'select public.set_hard_mode(true)'); // outside a session only hard mode charges

// one batch: a neutral app, two distractions, a study-ish app
const ev = (k, a, b) => ({ app_key: k, started_at: new Date(Date.now() - a * 60000).toISOString(), ended_at: new Date(Date.now() - b * 60000).toISOString() });
const batch = [ev('win:kakaotalk.exe', 30, 25), ev('web:youtube', 20, 17), ev('win:bank.exe', 16, 15), ev('win:steam.exe', 10, 6)];
const charged = (await asUser(db, U, 'select public.report_activity($1, $2::jsonb) c', [dev, JSON.stringify(batch)])).rows[0].c;
check('charged 3 + 4 = 7 (hard mode, before quota, 1/min)', charged === 7, charged);

const keys = (await db.query('select app_key, category from public.activity_events where user_id = $1 order by started_at', [U])).rows;
console.log(keys);
check('non-distraction names never stored', !keys.some((r) => /kakaotalk|bank/.test(r.app_key)));
check('masked as win:other', keys.filter((r) => r.app_key === 'win:other').length === 2);
check('distractions kept by name', keys.some((r) => r.app_key === 'web:youtube') && keys.some((r) => r.app_key === 'win:steam.exe'));

// a signal_lost event from before 20261202190000 (no longer charged, still shown)
const s = (await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at)
  values ($1, $2, $3, now() - interval '40 minutes', now()) returning id`, [U, g, dev])).rows[0].id;
await db.query(`insert into public.stat_events (user_id, hp_delta, reason, ref_id, local_day)
  values ($1, -12, 'signal_lost', $2, app_private.local_day($1, now()))`, [U, s]);

const h = (await asUser(db, U, 'select public.get_stat_history(50) h')).rows[0].h;
console.log(JSON.stringify(h, null, 1));
const yt = h.find((e) => e.detail?.app_key === 'web:youtube');
const st = h.find((e) => e.detail?.app_key === 'win:steam.exe');
check('youtube event: 3 min, -3', yt && yt.detail.minutes === 3 && yt.hp_delta === -3, yt);
check('steam event: 4 min, -4', st && st.detail.minutes === 4 && st.hp_delta === -4, st);
const sl = h.find((e) => e.reason === 'signal_lost');
check('signal_lost: goal title and 12 min', sl && sl.detail.goal_title === '리눅스마스터' && sl.detail.minutes === 12, sl);

const other = (await asUser(db, O, 'select public.get_stat_history(50) h')).rows[0].h;
check('other user sees nothing of U', Array.isArray(other) && other.length === 0, other);
let denied = false;
try { await db.exec('set role anon;'); await db.query('select public.get_stat_history(5)'); } catch { denied = true; } finally { await db.exec('reset role;'); }
check('anon denied', denied);
done();
