import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MIG, setup, newUser, check, done } from './harness.mjs';

const FIX = join(MIG, '20261130130000_day_reset_9am.sql');
// the later 06:00 switch is left out: this checks the 9am one on its own
const db = await setup({ skip: ['day_reset_9am', 'day_reset_6am'] });
const U = 'dddddddd-0000-0000-0000-000000000004';
await newUser(db, U, { realResetHour: true });

const q1 = async (sql, p = []) => Object.values((await db.query(sql, p)).rows[0])[0];
const todayOld = await q1(`select app_private.local_day($1, now())::text`, [U]);

await db.exec(readFileSync(FIX, 'utf8'));
const prof = (await db.query('select day_reset_hour, prev_day_reset_hour, day_reset_changed_on::text c from public.profiles where id = $1', [U])).rows[0];
console.log({ todayOld, prof });
check('hour 9, prev 4', prof.day_reset_hour === 9 && prof.prev_day_reset_hour === 4, prof);
const S = prof.c; // switch day
check('switch day = today + 1', (await q1(`select ($1::date + 1)::text`, [todayOld])) === S, S);
check('today unchanged', (await q1(`select app_private.local_day($1, now())::text`, [U])) === todayOld);

const at = (day, offset, hhmm) => `(('${day}'::date + ${offset})::timestamp + time '${hhmm}') at time zone 'Asia/Seoul'`;
const ld = async (expr) => q1(`select app_private.local_day($1, ${expr})::text`, [U]);
const plus = async (d, n) => q1(`select ($1::date + ${n})::text`, [d]);

check('switch day 03:59 -> previous day', (await ld(at(S, 0, '03:59'))) === (await plus(S, -1)));
check('switch day 04:00 -> switch day', (await ld(at(S, 0, '04:00'))) === S);
check('switch day 08:00 -> switch day (not previous)', (await ld(at(S, 0, '08:00'))) === S);
check('next morning 08:59 -> still switch day', (await ld(at(S, 1, '08:59'))) === S);
check('next morning 09:00 -> next day', (await ld(at(S, 1, '09:00'))) === (await plus(S, 1)));
check('two days later 08:59 -> S+1', (await ld(at(S, 2, '08:59'))) === (await plus(S, 1)));
check('the day before 05:00 -> old rule', (await ld(at(S, -1, '05:00'))) === (await plus(S, -1)));

const ends = async (d) => q1(`select (app_private.day_ends_at($1, $2::date) at time zone 'Asia/Seoul')::text`, [U, d]);
check('today ends 04:00 tomorrow', (await ends(await plus(S, -1))) === `${S} 04:00:00`, await ends(await plus(S, -1)));
check('switch day ends 09:00 the day after', (await ends(S)) === `${await plus(S, 1)} 09:00:00`, await ends(S));
check('later days end 09:00', (await ends(await plus(S, 1))) === `${await plus(S, 2)} 09:00:00`);

// a brand-new player gets 09:00 with no switch
const V = 'eeeeeeee-0000-0000-0000-000000000005';
await newUser(db, V, { realResetHour: true });
const pv = (await db.query('select day_reset_hour, day_reset_changed_on from public.profiles where id = $1', [V])).rows[0];
check('new player: 9, no switch', pv.day_reset_hour === 9 && pv.day_reset_changed_on === null, pv);
check('new player 08:59 belongs to previous day', (await q1(`select app_private.local_day($1, ${at(S, 1, '08:59')})::text`, [V])) === S);
done();
