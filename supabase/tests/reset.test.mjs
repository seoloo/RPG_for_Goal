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

// a short visit on the PC (2 seconds is enough)
const visit = ev('web:reset', 20, 18);
await report(U, pc, [visit]);
const after = await charOf(U);
check('reset: level 1, XP 0', after.level === 1 && Number(after.xp_total) === 0, after);
check('reset: full HP at level 1', after.hp === maxHp1 && after.max_hp === maxHp1, after);
check('reset: streak 0, counted as a fall', after.streak === 0 && after.deaths === before.deaths + 1, after);

const evts = (await db.query(`select xp_delta, hp_delta from public.stat_events where user_id = $1 and reason = 'reset'`, [U])).rows;
check('one reset event: all XP, HP to 0', evts.length === 1 && evts[0].xp_delta === -5000 && evts[0].hp_delta === -before.hp, evts);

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
