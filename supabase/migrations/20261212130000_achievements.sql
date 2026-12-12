-- Achievements: badges for milestones of the study itself. Records only: no XP,
-- HP or items, so the balance stays as it is. Each badge is a threshold on one
-- metric the server computes from its own records (sessions, settlements,
-- bosses, goals, the character), so a badge can never be claimed from the
-- client and earlier progress counts the first time it is checked.

create table public.achievement_defs (
  id           text primary key,
  name         text not null,
  description  text not null,
  metric       text not null check (metric in (
                 'study_minutes', 'kept_days', 'best_streak', 'best_day_minutes',
                 'best_day_percent', 'bosses_defeated', 'goals_achieved', 'level')),
  threshold    int not null check (threshold > 0),
  sort         int not null
);

create table public.user_achievements (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  achievement_id  text not null references public.achievement_defs (id),
  earned_on       date not null,
  earned_at       timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

alter table public.achievement_defs  enable row level security;
alter table public.user_achievements enable row level security;
create policy "read achievement defs" on public.achievement_defs
  for select to authenticated using (true);
create policy "read own achievements" on public.user_achievements
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.achievement_defs, public.user_achievements from anon;
revoke insert, update, delete, truncate on public.achievement_defs, public.user_achievements from authenticated;
grant select on public.achievement_defs, public.user_achievements to authenticated;

insert into public.achievement_defs (id, name, description, metric, threshold, sort) values
  ('kept_1',      '첫 승리',        '하루 약속을 처음으로 모두 지키기',         'kept_days',         1,    10),
  ('kept_30',     '서른 번의 승전', '약속을 모두 지킨 날 30일',                 'kept_days',         30,   11),
  ('kept_100',    '백전노장',       '약속을 모두 지킨 날 100일',                'kept_days',         100,  12),
  ('streak_3',    '사흘의 불씨',    '약속을 3일 연속으로 지키기',               'best_streak',       3,    20),
  ('streak_7',    '일주일 개근',    '약속을 7일 연속으로 지키기',               'best_streak',       7,    21),
  ('streak_30',   '한 달 개근',     '약속을 30일 연속으로 지키기',              'best_streak',       30,   22),
  ('streak_100',  '백일 수행',      '약속을 100일 연속으로 지키기',             'best_streak',       100,  23),
  ('hours_10',    '견습 학자',      '누적 공부 10시간',                         'study_minutes',     600,  30),
  ('hours_50',    '성실한 기사',    '누적 공부 50시간',                         'study_minutes',     3000, 31),
  ('hours_100',   '백 시간의 검',   '누적 공부 100시간',                        'study_minutes',     6000, 32),
  ('hours_300',   '현자의 서고',    '누적 공부 300시간',                        'study_minutes',     18000, 33),
  ('hours_1000',  '천 시간의 전설', '누적 공부 1000시간',                       'study_minutes',     60000, 34),
  ('day_4h',      '몰입의 날',      '하루에 4시간 공부하기',                    'best_day_minutes',  240,  40),
  ('day_8h',      '마라톤',         '하루에 8시간 공부하기',                    'best_day_minutes',  480,  41),
  ('day_double',  '한계 돌파',      '하루 약속의 2배 이상 공부하기',            'best_day_percent',  200,  42),
  ('boss_1',      '군주 사냥꾼',    '시험의 군주를 처음으로 처치하기',          'bosses_defeated',   1,    50),
  ('boss_3',      '세 개의 왕관',   '시험의 군주를 3번 처치하기',               'bosses_defeated',   3,    51),
  ('goal_1',      '첫 정복',        '목표를 처음으로 합격·달성으로 끝내기',     'goals_achieved',    1,    60),
  ('goal_3',      '다관왕',         '목표 3개를 합격·달성으로 끝내기',          'goals_achieved',    3,    61),
  ('level_10',    '이름 있는 모험가', '레벨 10 도달',                           'level',             10,   70),
  ('level_30',    '궁극의 경지',    '레벨 30 도달',                             'level',             30,   71);

-- Every metric a badge can ask for, from the server's own records. Day metrics
-- use settled game days: a day counts for the user when every goal settled
-- that day kept its promise.
create function app_private.achievement_metrics(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_out jsonb;
begin
  with days as (
    select d.local_day,
           bool_and(d.success) as kept,
           sum(d.studied_minutes)::int as studied,
           sum(d.target_minutes)::int as target
      from public.day_settlements d
     where d.user_id = p_user
     group by d.local_day
  ),
  runs as (
    select count(*) as n
      from (
        select kept,
               row_number() over (order by local_day)
               - row_number() over (partition by kept order by local_day) as grp
          from days
      ) r
     where kept
     group by grp
  )
  select jsonb_build_object(
    'study_minutes',    coalesce((select sum(s.credited_seconds) from public.study_sessions s
                                   where s.user_id = p_user), 0)::int / 60,
    'kept_days',        (select count(*) from days where kept)::int,
    'best_streak',      coalesce((select max(n) from runs), 0)::int,
    'best_day_minutes', coalesce((select max(studied) from days), 0),
    'best_day_percent', coalesce((select max(studied * 100 / target) from days where target > 0), 0),
    'bosses_defeated',  (select count(*) from public.goal_bosses b
                          where b.user_id = p_user and b.defeated_on is not null)::int,
    'goals_achieved',   (select count(*) from public.goals g
                          where g.user_id = p_user and g.status = 'achieved')::int,
    'level',            coalesce((select c.level from public.character_state c where c.user_id = p_user), 1)
  ) into v_out;
  return v_out;
end $$;

-- Awards every badge whose threshold is reached and returns the board: each
-- badge with the current value, when it was earned, and which ones are new now.
create function public.check_achievements() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user    uuid := app_private.require_user();
  v_today   date := app_private.local_day(v_user, now());
  v_metrics jsonb := app_private.achievement_metrics(v_user);
  v_new     text[];
  v_out     jsonb;
begin
  with won as (
    insert into public.user_achievements (user_id, achievement_id, earned_on)
    select v_user, a.id, v_today
      from public.achievement_defs a
     where (v_metrics ->> a.metric)::int >= a.threshold
    on conflict (user_id, achievement_id) do nothing
    returning achievement_id
  )
  select coalesce(array_agg(achievement_id), '{}') into v_new from won;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id, 'name', a.name, 'description', a.description,
           'metric', a.metric, 'threshold', a.threshold,
           'value', (v_metrics ->> a.metric)::int,
           'earned_on', u.earned_on,
           'new', a.id = any (v_new)) order by a.sort), '[]'::jsonb)
    into v_out
    from public.achievement_defs a
    left join public.user_achievements u on u.achievement_id = a.id and u.user_id = v_user;
  return v_out;
end $$;

revoke all on function app_private.achievement_metrics(uuid) from public, anon, authenticated;
revoke all on function public.check_achievements()           from public, anon;
grant execute on function public.check_achievements()        to authenticated;
