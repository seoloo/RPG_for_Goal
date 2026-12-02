// The one-time undo of out-of-session penalties (20261202160100) erases them and
// the death they caused, and puts the character back where it was.
import { readFileSync } from 'node:fs';
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = 'cdcdcdcd-0000-0000-0000-0000000000cd';
await newUser(db, U);
const undo = readFileSync(new URL('../migrations/20261202160100_undo_out_of_session_penalties.sql', import.meta.url), 'utf8');
const charOf = async () => (await db.query('select level, xp_total, hp, max_hp, streak, deaths from public.character_state where user_id = $1', [U])).rows[0];
const apply = (xp, hp, reason) => db.query('select app_private.apply_stat_event($1, $2, $3, $4, null, null)', [U, xp, hp, reason]);

// history: two successful days, a correction capped at max HP, a penalty in a session
const g = (await asUser(db, U, `insert into public.goals (title) values ('리눅스') returning id`)).rows[0].id;
for (const [n, xp] of [[2, 420], [1, 274]]) {
  await db.query(`insert into public.day_settlements (goal_id, local_day, user_id, target_minutes, studied_minutes, success, xp_delta, hp_delta)
    values ($1, current_date - $2::int, $3, 60, 60, true, $4, 10)`, [g, n, U, xp]);
  await apply(xp, 10, 'day_success');
}
await apply(0, -20, 'agent_missing');
await apply(0, 40, 'correction');
await apply(0, -2, 'distraction_in_session');
await db.query('update public.character_state set streak = 2 where user_id = $1', [U]);
const before = await charOf();

// the wrong penalties, enough to die, and more after the revive
for (let i = 0; i < 60; i++) await apply(0, -2, 'distraction_before_quota');
const dead = await charOf();
check('setup: died from them', dead.deaths === 1 && dead.streak === 0 && Number(dead.xp_total) < Number(before.xp_total), dead);

await db.exec(undo);
const after = await charOf();
check('XP and level back', Number(after.xp_total) === Number(before.xp_total) && after.level === before.level, [before, after]);
check('HP back', after.hp === before.hp && after.max_hp === before.max_hp, [before, after]);
check('no death, streak back', after.deaths === 0 && after.streak === 2, after);
const left = (await db.query(`select reason from public.stat_events where user_id = $1 and reason in ('distraction_before_quota', 'death')`, [U])).rows;
check('penalty and death rows gone', left.length === 0, left);
const kept = (await db.query(`select count(*)::int n from public.stat_events where user_id = $1 and reason = 'distraction_in_session'`, [U])).rows[0].n;
check('in-session penalty kept', kept === 1, kept);

// running it again changes nothing
await db.exec(undo);
check('idempotent', JSON.stringify(await charOf()) === JSON.stringify(after));

// a stored state the ledger cannot explain aborts without changes
await apply(0, -2, 'distraction_before_quota');
await db.query('update public.character_state set xp_total = xp_total + 7 where user_id = $1', [U]);
const odd = await charOf();
let aborted = false;
try {
  await db.exec(undo);
} catch {
  aborted = true;
}
check('mismatch aborts, nothing changed', aborted && JSON.stringify(await charOf()) === JSON.stringify(odd));
done();
