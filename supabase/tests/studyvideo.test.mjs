import { setup, newUser, asUser, check, done } from './harness.mjs';

// Study videos: keywords (next day on, removal at once), the study key is not
// charged or blocked, and only up to the daily cap.
const db = await setup();
const U = '99999999-0000-0000-0000-000000000012';
const O = '88888888-0000-0000-0000-000000000012';
await newUser(db, U);
await newUser(db, O);
const g = (await asUser(db, U, `insert into public.goals (title) values ('금융도메인') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [g]);
const dev = (await asUser(db, U, `select public.register_device('windows', 'pc') id`)).rows[0].id;
const today = (await db.query('select app_private.local_day($1, now()) d', [U])).rows[0].d;
const state = async () => (await asUser(db, U, 'select public.get_blocking_state() s')).rows[0].s;
const list = async () => (await asUser(db, U, 'select public.get_study_keywords() k')).rows[0].k;
const fails = async (sql, args) => {
  try { await asUser(db, U, sql, args); return null; } catch (e) { return e.code; }
};

// adding: normalized, from tomorrow, idempotent
const from = (await asUser(db, U, `select public.add_study_keyword('  ADsP  ') d`)).rows[0].d;
check('added from tomorrow', from.getTime() > today.getTime(), { from, today });
await asUser(db, U, `select public.add_study_keyword('adsp')`);
let k = await list();
check('one normalized keyword, not active yet', k.keywords.length === 1 && k.keywords[0].keyword === 'adsp' && k.keywords[0].active === false, k);
check('not in force today', (await state()).study_keywords.length === 0, await state());

// refused keywords
check('too broad refused', (await fails(`select public.add_study_keyword('금 융')`)) === '22023');
check('too short ASCII refused', (await fails(`select public.add_study_keyword('PD')`)) === '22023');
check('too long refused', (await fails(`select public.add_study_keyword($1)`, ['x'.repeat(31)])) === '22023');

// a session is running: plain YouTube is charged, a study video key without keywords in force too
const s = (await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at)
  values ($1, $2, $3, now() - interval '3 hours', now()) returning id`, [U, g, dev])).rows[0].id;
const base = Date.now();
const ev = (k, a, b) => ({ app_key: k, started_at: new Date(base - a * 60000).toISOString(), ended_at: new Date(base - b * 60000).toISOString() });
const report = async (batch) => (await asUser(db, U, 'select public.report_activity($1, $2::jsonb) c', [dev, JSON.stringify(batch)])).rows[0].c;
const c0 = await report([ev('web:youtube-study', 170, 169)]);
const k0 = (await db.query(`select app_key, category, hp_charged from public.activity_events where user_id = $1`, [U])).rows;
check('study key without keywords = youtube, charged', c0 === 2 && k0.length === 1 && k0[0].app_key === 'web:youtube', { c0, k0 });

// the keyword reaches its day
await db.query('update public.study_keywords set added_on = $2 where user_id = $1', [U, today]);
let st = await state();
check('in force: sent to the PC', JSON.stringify(st.study_keywords) === '["adsp"]' && st.study_video_left_minutes === 120, st);
check('study key never in distraction keys', !st.distraction_keys.includes('web:youtube-study'), st.distraction_keys);
check('session still blocks distractions', st.block === true, st);

check('study video in session: no HP', (await report([ev('web:youtube-study', 160, 100)])) === 0);
const kept = (await db.query(`select count(*)::int n from public.activity_events where user_id = $1 and app_key = 'web:youtube-study'`, [U])).rows[0].n;
check('study key kept by name', kept === 1, kept);
k = await list();
check('60 min used', k.used_minutes === 60 && k.cap_minutes === 120, k);

check('second hour still free', (await report([ev('web:youtube-study', 90, 30)])) === 0);
st = await state();
check('cap used: no keywords for the PC', st.study_keywords.length === 0 && st.study_video_left_minutes === 0, st);
check('past the cap: plain youtube, charged', (await report([ev('web:youtube-study', 20, 18)])) === 4);

// removal is immediate
await db.query(`delete from public.activity_events where user_id = $1 and app_key = 'web:youtube-study'`, [U]);
check('cap free again', (await state()).study_keywords.length === 1);
await asUser(db, U, `select public.remove_study_keyword('ADSP')`);
check('removed: out today', (await state()).study_keywords.length === 0 && (await list()).keywords.length === 0);

// limit
for (let i = 0; i < 30; i++) await asUser(db, U, 'select public.add_study_keyword($1)', [`키워드${i}`]);
check('31st refused', (await fails(`select public.add_study_keyword('한도초과')`)) === '54000');

// other users and anon
const other = (await asUser(db, O, 'select count(*)::int n from public.study_keywords')).rows[0].n;
check('other user sees none', other === 0, other);
let denied = false;
try { await db.exec('set role anon;'); await db.query(`select public.add_study_keyword('etl')`); } catch { denied = true; } finally { await db.exec('reset role;'); }
check('anon denied', denied);
let direct = false;
try { await asUser(db, U, `insert into public.study_keywords (user_id, keyword, added_on) values ($1, 'etl', now())`, [U]); } catch { direct = true; }
check('no direct insert', direct);
void s;
done();
