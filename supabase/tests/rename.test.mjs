// A goal can be renamed by its owner only, and only its name (or date) changes.
import { setup, newUser, asUser, check, done } from './harness.mjs';

const db = await setup();
const U = '7e7e7e7e-0000-0000-0000-000000000001';
const O = '7e7e7e7e-0000-0000-0000-000000000002';
await newUser(db, U);
await newUser(db, O);
const g = (await asUser(db, U, `insert into public.goals (title) values ('정처기') returning id`)).rows[0].id;

const renamed = (await asUser(db, U, `update public.goals set title = '정보처리기사 실기' where id = $1 returning title`, [g])).rows;
check('owner renames the goal', renamed.length === 1 && renamed[0].title === '정보처리기사 실기', renamed);

const theirs = (await asUser(db, O, `update public.goals set title = 'hacked' where id = $1 returning id`, [g])).rows;
const title = (await db.query('select title from public.goals where id = $1', [g])).rows[0].title;
check("another user cannot rename it", theirs.length === 0 && title === '정보처리기사 실기', { theirs, title });

let statusDenied = false;
try {
  await asUser(db, U, `update public.goals set status = 'archived' where id = $1`, [g]);
} catch {
  statusDenied = true;
}
check('status still only through close_goal', statusDenied);

let empty = false;
try {
  await asUser(db, U, `update public.goals set title = '' where id = $1`, [g]);
} catch {
  empty = true;
}
check('empty name refused', empty);
done();
