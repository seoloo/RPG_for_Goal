// Reset rule: a reset site opened on the PC starts the character over.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'aaaaaaaa-0000-0000-0000-00000000000a';
const P = 'bbbbbbbb-0000-0000-0000-00000000000b';
await newUser(db, U);
await newUser(db, P);

const maxHp1 = (await db.query('select app_private.max_hp(1) m')).rows[0].m;
const ev = (k, a, b) => ({ app_key: k, started_at: new Date(Date.now() - a * 1000).toISOString(), ended_at: new Date(Date.now() - b * 1000).toISOString() });
const report = (id, dev, batch) => asUser(db, id, 'select public.report_activity($1, $2::jsonb)', [dev, JSON.stringify(batch)]);
const charOf = async (id) => (await db.query('select level, xp_total, hp, max_hp, streak, deaths from public.character_state where user_id = $1', [id])).rows[0];

// a grown character: level up through the ledger, some streak
await db.query(`select app_private.apply_stat_event($1, 5000, -10, 'day_success', null, null)`, [U]);
await db.query('update public.character_state set streak = 4 where user_id = $1', [U]);
const before = await charOf(U);
check('setup: above level 1', before.level > 1 && Number(before.xp_total) === 5000, before);

const pc = (await asUser(db, U, `select public.register_device('windows', 'PC') id`)).rows[0].id;
const phone = (await asUser(db, U, `select public.register_device('ios', 'iPhone') id`)).rows[0].id;

// from the phone: ignored (PC only)
await report(U, phone, [ev('web:reset', 30, 27)]);
check('non-PC device: no reset', (await charOf(U)).level === before.level);

// a user rule cannot loosen it
await asUser(db, U, `select public.set_app_rule('web:reset', 'neutral')`);

// progress to lose: collection, a boss with damage, study yesterday and today, a session running now
const g = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_daily_commitment($1, 60)', [g]);
const today = (await db.query('select app_private.local_day($1, now()) d', [U])).rows[0].d;
const dayStr = (n) => new Date(today.getTime() + n * 86400000).toISOString().slice(0, 10);
await asUser(db, U, 'select public.set_boss_plan($1, $2, 20)', [g, dayStr(30)]);
await db.query('update public.goal_bosses set started_on = $2 where goal_id = $1', [g, dayStr(-3)]);
await db.query(`insert into public.user_collectibles (user_id, collectible_id) values ($1, 'slime_ink'), ($1, 'owl_scribe')`, [U]);
const yesterdayAt = (await db.query(`select app_private.day_ends_at($1, $2::date) - interval '3 hours' t`, [U, dayStr(-1)])).rows[0].t;
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, $4, $4, $4::timestamptz + interval '1 hour', 3600, 'completed'),
         ($1, $2, $3, now() - interval '50 minutes', now() - interval '20 minutes', now() - interval '20 minutes', 1800, 'completed')`,
  [U, g, pc, yesterdayAt]);
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, credited_seconds)
  values ($1, $2, $3, now() - interval '10 minutes', now() - interval '1 minute', 540)`, [U, g, pc]);
const bossDamage = async () => (await asUser(db, U, 'select public.get_boss_status() b')).rows[0].b[0].damage_minutes;
const studiedToday = async () => (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t.goals[0].studied_minutes;
check('setup: boss took 99 minutes, 39 today', (await bossDamage()) === 99 && (await studiedToday()) === 39, [await bossDamage(), await studiedToday()]);

// a short visit on the PC (2 seconds is enough)
const visit = ev('web:reset', 20, 18);
await report(U, pc, [visit]);
const after = await charOf(U);
check('reset: level 1, XP 0', after.level === 1 && Number(after.xp_total) === 0, after);
check('reset: full HP at level 1', after.hp === maxHp1 && after.max_hp === maxHp1, after);
check('reset: streak 0, counted as a fall', after.streak === 0 && after.deaths === before.deaths + 1, after);

const evts = (await db.query(`select xp_delta, hp_delta from public.stat_events where user_id = $1 and reason = 'reset'`, [U])).rows;
check('one reset event: all XP, HP to 0', evts.length === 1 && evts[0].xp_delta === -5000 && evts[0].hp_delta === -before.hp, evts);

const owned = (await db.query('select count(*)::int n from public.user_collectibles where user_id = $1', [U])).rows[0].n;
check('reset: collection deleted', owned === 0, owned);
check('reset: today studied 0 (quota starts over)', (await studiedToday()) === 0, await studiedToday());
const running = (await db.query(`select status, credited_seconds from public.study_sessions where user_id = $1 and started_at > now() - interval '15 minutes'`, [U])).rows[0];
check('reset: running session aborted without credit', running.status === 'aborted' && running.credited_seconds === 0, running);
check('reset: boss back to full HP', (await bossDamage()) === 0, await bossDamage());
const boss = (await db.query('select started_on, defeated_on from public.goal_bosses where goal_id = $1', [g])).rows[0];
check('reset: boss counts as summoned today, still standing', boss.started_on.getTime() === today.getTime() && boss.defeated_on === null, boss);
const kept = (await db.query(`select
    (select credited_seconds from public.study_sessions where user_id = $1 and started_at = $2) as yesterday,
    (select status from public.goals where id = $3) as goal,
    (select count(*)::int from public.daily_commitments where goal_id = $3) as commitments`, [U, yesterdayAt, g])).rows[0];
check('kept: goal, commitment, past study record', kept.yesterday === 3600 && kept.goal === 'active' && kept.commitments === 1, kept);

// the phone/PC heartbeat on the aborted session gets the "not active" code the apps handle
let gone = null;
try {
  await asUser(db, U, `select public.session_heartbeat(id) from public.study_sessions where user_id = $1 and status = 'aborted'`, [U]);
} catch (e) {
  gone = e.code;
}
check('heartbeat after reset: P0002', gone === 'P0002', gone);

// retrying the same batch does not reset twice; neither does the next minute of the same visit
await report(U, pc, [visit, ev('web:reset', 15, 5)]);
const count = (await db.query(`select count(*)::int n from public.stat_events where user_id = $1 and reason = 'reset'`, [U])).rows[0].n;
check('no second reset within 10 minutes', count === 1, count);

// the record says only "reset": neutral row, not in the weekly distraction list
const row = (await db.query(`select app_key, category, hp_charged from public.activity_events where user_id = $1 and app_key = 'web:reset' limit 1`, [U])).rows[0];
check('activity stored as neutral web:reset', row?.category === 'neutral' && row.hp_charged === 0, row);
const weekly = (await asUser(db, U, 'select public.get_weekly_report(0) r')).rows[0].r;
check('not listed as a distraction', !weekly.top_distractions.some((t) => t.app_key === 'web:reset'), weekly.top_distractions);
const hist = (await asUser(db, U, 'select public.get_stat_history(10) h')).rows[0].h;
check('history shows a reset entry', hist.some((h) => h.reason === 'reset'), hist);

// someone else's device id does not work
const otherPc = (await asUser(db, P, `select public.register_device('windows', 'PC2') id`)).rows[0].id;
await db.query(`select app_private.apply_stat_event($1, 3000, 0, 'day_success', null, null)`, [P]);
let denied = false;
try {
  await report(U, otherPc, [ev('web:reset', 9, 7)]);
} catch {
  denied = true;
}
check("another user's PC is refused", denied && Number((await charOf(P)).xp_total) === 3000);

// the reset function stays internal
let hidden = false;
try {
  await asUser(db, U, `select app_private.reset_character($1, current_date)`, [U]);
} catch {
  hidden = true;
}
check('reset_character not callable by clients', hidden);
done();
