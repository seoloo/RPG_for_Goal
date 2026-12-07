import { setup, newUser, asSession, check, done } from './harness.mjs';

// The PC agent's presence cannot be faked or dropped from another signed-in
// client (20261207120000_agent_session_binding.sql).
const db = await setup();

const AGENT = 'agent-session';
const PHONE = 'phone-session';

const hp = async (u) => (await db.query('select hp from public.character_state where user_id = $1', [u])).rows[0].hp;
const ev = async (u, r) =>
  (await db.query('select count(*)::int n from public.stat_events where user_id = $1 and reason = $2', [u, r])).rows[0].n;
const call = (u, s, sql, params) => asSession(db, u, s, sql, params);

/** User with a goal, a phone device and a PC registered by the agent's session. */
async function setupUser(id) {
  await newUser(db, id);
  const g = (await call(id, PHONE, `insert into public.goals (title) values ('정보처리기사') returning id`)).rows[0].id;
  const phone = (await call(id, PHONE, `select public.register_device('web', 'phone') id`)).rows[0].id;
  const pc = (await call(id, AGENT, `select public.register_device('windows', 'PC') id`)).rows[0].id;
  return { g, phone, pc };
}
async function startSession(u, g, dev) {
  await db.query(
    `insert into public.study_sessions (user_id, goal_id, device_id, started_at, last_heartbeat_at)
     values ($1, $2, $3, now() - interval '10 minutes', now())`,
    [u, g, dev],
  );
}
const ping = (u, s, pc, shutdown = false) =>
  call(u, s, 'select public.device_ping($1, $2)', [pc, shutdown]);

// --- the agent itself: pings and a graceful shutdown cost nothing
const A = 'aaaaaaaa-0000-0000-0000-00000000000a';
{
  const { g, phone, pc } = await setupUser(A);
  const bound = (await db.query('select agent_session from public.devices where id = $1', [pc])).rows[0];
  check('PC bound to the registering session', bound.agent_session === AGENT, bound);
  const ph = (await db.query('select agent_session from public.devices where id = $1', [phone])).rows[0];
  check('phone is never bound', ph.agent_session === null, ph);
  await startSession(A, g, phone);
  await ping(A, AGENT, pc);
  await ping(A, AGENT, pc, true);
  await db.query('select app_private.run_maintenance()');
  check('agent pings and shuts down: no penalty', (await hp(A)) === 100, await hp(A));
}

// --- the phone speaks for the PC mid-session: the agent counts as gone (-20 once)
const B = 'bbbbbbbb-0000-0000-0000-00000000000b';
{
  const { g, phone, pc } = await setupUser(B);
  await startSession(B, g, phone);
  await ping(B, PHONE, pc, true); // "the PC shut down", sent from the phone
  check('fake shutdown from another session: -20', (await hp(B)) === 80 && (await ev(B, 'agent_missing')) === 1, await hp(B));
  await ping(B, PHONE, pc);
  await ping(B, AGENT, pc); // the real agent comes back: rebinds, not charged twice
  await db.query('select app_private.run_maintenance()');
  check('still charged once per session', (await ev(B, 'agent_missing')) === 1, await ev(B, 'agent_missing'));
}

// --- outside a session or detox, signing in again on the PC is free
const C = 'cccccccc-0000-0000-0000-00000000000c';
{
  const { pc } = await setupUser(C);
  await ping(C, 'new-agent-session', pc);
  const bound = (await db.query('select agent_session from public.devices where id = $1', [pc])).rows[0];
  check('rebinds outside a session without penalty', bound.agent_session === 'new-agent-session' && (await hp(C)) === 100, {
    bound,
    hp: await hp(C),
  });
}

// --- devices from before the binding bind on their next ping, free
const D = 'dddddddd-0000-0000-0000-00000000000d';
{
  const { g, phone, pc } = await setupUser(D);
  await db.query('update public.devices set agent_session = null where id = $1', [pc]);
  await startSession(D, g, phone);
  await ping(D, AGENT, pc);
  check('legacy device binds without penalty', (await hp(D)) === 100, await hp(D));
}

// --- revoking the running PC mid-session: -20; revoking a PC that was off: nothing
const E = 'eeeeeeee-0000-0000-0000-00000000000e';
{
  const { g, phone, pc } = await setupUser(E);
  const oldPc = (await call(E, AGENT, `select public.register_device('windows', 'old PC') id`)).rows[0].id;
  await db.query(`update public.devices set last_seen_at = now() - interval '3 days', created_at = now() - interval '4 days' where id = $1`, [oldPc]);
  await startSession(E, g, phone);
  await call(E, PHONE, 'select public.revoke_device($1)', [oldPc]);
  check('revoking a PC that was off: no penalty', (await hp(E)) === 100, await hp(E));
  await call(E, PHONE, 'select public.revoke_device($1)', [pc]);
  check('revoking the running PC mid-session: -20', (await hp(E)) === 80, await hp(E));
  await db.query('select app_private.run_maintenance()');
  check('not charged again by maintenance', (await ev(E, 'agent_missing')) === 1, await ev(E, 'agent_missing'));
}

// --- the same during a detox
const F = 'ffffffff-0000-0000-0000-00000000000f';
{
  const { pc } = await setupUser(F);
  await db.query(
    `insert into public.detox_sessions (user_id, started_at, ends_at) values ($1, now() - interval '5 minutes', now() + interval '1 hour')`,
    [F],
  );
  await call(F, PHONE, 'select public.revoke_device($1)', [pc]);
  check('revoking the running PC mid-detox: -20', (await hp(F)) === 80 && (await ev(F, 'agent_missing_detox')) === 1, await hp(F));
}

// --- another user's device is still refused
{
  const other = (await db.query(`select id from public.devices where user_id = $1 and platform = 'windows' limit 1`, [A])).rows[0].id;
  let refused = false;
  try {
    await ping(B, PHONE, other);
  } catch {
    refused = true;
  }
  check("pinging another user's PC is refused", refused);
  check("their binding is untouched", (await db.query('select agent_session from public.devices where id = $1', [other])).rows[0].agent_session === AGENT);
}
done();
