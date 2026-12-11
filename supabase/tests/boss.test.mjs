import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = '33333333-3333-3333-3333-333333333333';
const V = '44444444-4444-4444-4444-444444444444';
await newUser(db, U, { createdDaysAgo: 30 });
await newUser(db, V, { createdDaysAgo: 30 });
const g = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;
const dev = (await db.query(`insert into public.devices (user_id, platform, name) values ($1, 'web', 'p') returning id`, [U])).rows[0].id;
const today = (await db.query(`select app_private.local_day($1, now()) as d`, [U])).rows[0].d;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const plus = (n) => iso(new Date(today.getTime() + n * 86400000));

async function expectError(name, sql, params, code) {
  try {
    await asUser(db, U, sql, params);
    check(name, false, 'no error');
  } catch (e) {
    check(name, !code || e.code === code, e.code + ' ' + e.message);
  }
}

// validation
await expectError('rejects < 10 hours', 'select public.set_boss_plan($1, $2, 5)', [g, plus(30)], '22023');
await expectError('rejects deadline < 7 days on creation', 'select public.set_boss_plan($1, $2, 20)', [g, plus(3)], '22023');
let threw = false;
try { await asUser(db, V, 'select public.set_boss_plan($1, $2, 20)', [g, plus(30)]); } catch (e) { threw = e.code === '42501'; }
check('other user gets 42501', threw);

// create: 20h by +30 days -> applies today
let from = (await asUser(db, U, 'select public.set_boss_plan($1, $2, 20) as f', [g, plus(30)])).rows[0].f;
check('creation applies today', iso(from) === iso(today), from);
// easier (fewer hours) -> tomorrow
from = (await asUser(db, U, 'select public.set_boss_plan($1, $2, 10) as f', [g, plus(30)])).rows[0].f;
check('fewer hours applies tomorrow', iso(from) === plus(1), from);
// later deadline -> tomorrow
from = (await asUser(db, U, 'select public.set_boss_plan($1, $2, 30) as f', [g, plus(40)])).rows[0].f;
check('later deadline applies tomorrow', iso(from) === plus(1), from);
// harder -> today
from = (await asUser(db, U, 'select public.set_boss_plan($1, $2, 25) as f', [g, plus(30)])).rows[0].f;
check('more hours, same deadline applies today', iso(from) === iso(today), from);

let st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
console.log(JSON.stringify(st));
check('status active 25h, pending tomorrow 30h', st[0].status === 'active' && st[0].total_minutes === 1500 && st[0].pending?.total_minutes === 1800, st[0]);
check('not enraged with 30 days left', st[0].enraged === false);

// client cannot write boss tables directly
threw = false;
try { await asUser(db, U, `update public.goal_bosses set defeated_on = now()::date`); } catch { threw = true; }
check('client cannot update goal_bosses', threw);
const other = (await asUser(db, V, 'select count(*)::int as n from public.goal_bosses')).rows[0].n;
check('other user sees no bosses (RLS)', other === 0, other);

// Hours filled: move the boss start back 3 days and log 26h of study on day -2. Settle.
await db.query(`update public.goal_bosses set started_on = $2::date - 3 where goal_id = $1`, [g, iso(today)]);
await db.query(`update public.boss_plans set effective_from = $2::date - 3 where goal_id = $1 and effective_from = $2::date`, [g, iso(today)]);
await db.query(`insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at, ended_at, credited_seconds, status)
  values ($1, $2, $3, now() - interval '2 days', now() - interval '2 days', now() - interval '2 days', 43200, 'completed'),
         ($1, $2, $3, now() - interval '2 days' + interval '1 minute', now() - interval '2 days', now() - interval '2 days', 50400, 'completed')`, [U, g, dev]);
await db.query('select app_private.settle_due_days()');
st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
console.log(JSON.stringify(st));
check('hours filled: still standing while the goal is open', st[0].status === 'active' && st[0].damage_minutes >= st[0].total_minutes, st[0]);
check('hours filled: no rage', st[0].enraged === false, st[0]);
// Finishing the goal as achieved: judged by the settlement of that last day.
await asUser(db, U, `select public.close_goal($1, 'achieved')`, [g]);
await db.query('select app_private.settle_due_days()');
st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
check('not judged before the last day is over', st[0].status === 'active', st[0]);
await db.query('select app_private.check_bosses($1, $2::date)', [U, iso(today)]);
st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
check('boss defeated', st[0].status === 'defeated', st[0]);
check('no pending plan once finished', st[0].pending === null, st[0].pending);
check('reward 300 + 10*25h = 550', st[0].reward_xp === 550, st[0].reward_xp);
const item = (await db.query(`select rarity from public.collectible_defs where id = $1`, [st[0].reward_collectible])).rows[0];
check('reward collectible is epic+', item && ['epic', 'legendary'].includes(item.rarity), item);
const ev = (await db.query(`select xp_delta from public.stat_events where user_id = $1 and reason = 'boss_defeated'`, [U])).rows;
check('one boss_defeated event', ev.length === 1 && ev[0].xp_delta === 550, ev);
await db.query('select app_private.check_bosses($1, $2::date)', [U, iso(today)]);
const ev2 = (await db.query(`select count(*)::int as n from public.stat_events where user_id = $1 and reason = 'boss_defeated'`, [U])).rows[0].n;
check('re-check does not pay twice', ev2 === 1, ev2);
await expectError('finished goal cannot be re-planned', 'select public.set_boss_plan($1, $2, 40)', [g, plus(30)], '42501');

// Flee + rage: second goal, boss deadline already passed by moving rows back.
const g2 = (await asUser(db, U, `insert into public.goals (title) values ('토익') returning id`)).rows[0].id;
await asUser(db, U, 'select public.set_boss_plan($1, $2, 100)', [g2, plus(10)]);
await db.query(`update public.goal_bosses set started_on = $2::date - 20 where goal_id = $1`, [g2, iso(today)]);
await db.query(`update public.boss_plans set effective_from = $2::date - 20 where goal_id = $1`, [g2, iso(today)]);
st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
const b2 = st.find((b) => b.goal_id === g2);
check('enraged: 10 days left is > 7, so not yet', b2.enraged === false, b2);
await db.query(`update public.boss_plans set deadline = $2::date + 5 where goal_id = $1`, [g2, iso(today)]);
st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
check('enraged: 5 days left, behind pace', st.find((b) => b.goal_id === g2).enraged === true);
await db.query(`update public.boss_plans set deadline = $2::date - 2 where goal_id = $1`, [g2, iso(today)]);
await db.query('select app_private.settle_due_days()');
st = (await asUser(db, U, 'select public.get_boss_status() as s')).rows[0].s;
check('fled after deadline', st.find((b) => b.goal_id === g2).status === 'fled', st.find((b) => b.goal_id === g2));
// A boss brought back after its reward was paid falls again without paying again.
await db.query('update public.goal_bosses set defeated_on = null where goal_id = $1', [g]);
await db.query('select app_private.check_bosses($1, $2::date)', [U, iso(today)]);
const again = (await db.query(`select b.defeated_on is not null as down,
  (select count(*)::int from public.stat_events where user_id = $1 and reason = 'boss_defeated') as paid
  from public.goal_bosses b where b.goal_id = $2`, [U, g])).rows[0];
check('revived boss: falls again, paid once', again.down && again.paid === 1, again);
done();
