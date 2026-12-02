// Day end moves from 09:00 to 06:00 from the next game day (20261202130100).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MIG, setup, newUser, asUser, check, done } from './harness.mjs';

const FIX = join(MIG, '20261202130100_day_reset_6am.sql');
const db = await setup({ skip: ['day_reset_6am'] });
const U = 'dddddddd-0000-0000-0000-000000000006';
await newUser(db, U, { realResetHour: true });

const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const todayOld = await q1(`select app_private.local_day($1, now())::text`, [U]);
check('before: day ends at 9', (await q1('select day_reset_hour from public.profiles where id = $1', [U])) === 9);

await db.exec(readFileSync(FIX, 'utf8'));
const prof = (await db.query('select day_reset_hour, prev_day_reset_hour, day_reset_changed_on::text c from public.profiles where id = $1', [U])).rows[0];
check('hour 6, prev 9', prof.day_reset_hour === 6 && prof.prev_day_reset_hour === 9, prof);
const S = prof.c; // first game day on the new hour
check('switch day = today + 1', (await q1(`select ($1::date + 1)::text`, [todayOld])) === S, S);
check('today unchanged', (await q1(`select app_private.local_day($1, now())::text`, [U])) === todayOld);

const at = (day, offset, hhmm) => `(('${day}'::date + ${offset})::timestamp + time '${hhmm}') at time zone 'Asia/Seoul'`;
const ld = async (expr) => q1(`select app_private.local_day($1, ${expr})::text`, [U]);
const plus = async (d, n) => q1(`select ($1::date + ${n})::text`, [d]);

check('switch day 08:59 -> still today (old 09:00 end)', (await ld(at(S, 0, '08:59'))) === (await plus(S, -1)));
check('switch day 09:00 -> switch day', (await ld(at(S, 0, '09:00'))) === S);
check('next morning 05:59 -> still switch day', (await ld(at(S, 1, '05:59'))) === S);
check('next morning 06:00 -> next day', (await ld(at(S, 1, '06:00'))) === (await plus(S, 1)));
check('two days later 05:59 -> S+1', (await ld(at(S, 2, '05:59'))) === (await plus(S, 1)));

const ends = async (d) => q1(`select (app_private.day_ends_at($1, $2::date) at time zone 'Asia/Seoul')::text`, [U, d]);
check('today ends 09:00 tomorrow (unchanged)', (await ends(await plus(S, -1))) === `${S} 09:00:00`, await ends(await plus(S, -1)));
check('switch day ends 06:00 the day after', (await ends(S)) === `${await plus(S, 1)} 06:00:00`, await ends(S));
check('later days end 06:00', (await ends(await plus(S, 1))) === `${await plus(S, 2)} 06:00:00`);

// today's status still counts down to 09:00 tomorrow
const t = (await asUser(db, U, 'select public.get_today_status() t')).rows[0].t;
check('today status: local day and end unchanged', t.local_day === todayOld && t.day_ends_at.startsWith(S), t.day_ends_at);

// a brand-new player gets 06:00 with no switch
const V = 'eeeeeeee-0000-0000-0000-000000000007';
await newUser(db, V, { realResetHour: true });
const pv = (await db.query('select day_reset_hour, day_reset_changed_on from public.profiles where id = $1', [V])).rows[0];
check('new player: 6, no switch', pv.day_reset_hour === 6 && pv.day_reset_changed_on === null, pv);
check('new player 05:59 belongs to previous day', (await q1(`select app_private.local_day($1, ${at(S, 1, '05:59')})::text`, [V])) === S);
done();
