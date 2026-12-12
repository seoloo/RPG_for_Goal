import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import type { Achievement, Conquest } from '@rpg/api';
import { AchievementList } from '@/features/records/AchievementBook';
import { AchievementOverlay } from '@/features/records/AchievementOverlay';
import { ConquestList } from '@/features/records/ConquestBook';

const FAKE_CONQUESTS: Conquest[] = [
  {
    goalId: 'dev-linux',
    title: '리눅스마스터 2급',
    status: 'achieved',
    firstDay: '2026-11-30',
    lastDay: '2026-12-12',
    finishing: false,
    studiedMinutes: 1957,
    settledDays: 12,
    keptDays: 11,
    bestRun: 9,
    boss: { status: 'defeated', totalMinutes: 1500, deadline: '2026-12-12', rewardXp: 550, rewardName: '시계탑 거인', rewardRarity: 'epic' },
  },
  {
    goalId: 'dev-toeic',
    title: '토익스피킹',
    status: 'archived',
    firstDay: '2026-12-04',
    lastDay: '2026-12-12',
    finishing: true,
    studiedMinutes: 311,
    settledDays: 8,
    keptDays: 6,
    bestRun: 4,
    boss: { status: 'active', totalMinutes: 1200, deadline: '2027-01-03', rewardXp: 0, rewardName: null, rewardRarity: null },
  },
];

const badge = (
  id: string,
  name: string,
  description: string,
  metric: Achievement['metric'],
  threshold: number,
  value: number,
  earnedOn: string | null,
  isNew = false,
): Achievement => ({ id, name, description, metric, threshold, value, earnedOn, isNew });

const FAKE_ACHIEVEMENTS: Achievement[] = [
  badge('kept_1', '첫 승리', '하루 약속을 처음으로 모두 지키기', 'kept_days', 1, 11, '2026-11-30'),
  badge('kept_30', '서른 번의 승전', '약속을 모두 지킨 날 30일', 'kept_days', 30, 11, null),
  badge('streak_7', '일주일 개근', '약속을 7일 연속으로 지키기', 'best_streak', 7, 9, '2026-12-07'),
  badge('streak_30', '한 달 개근', '약속을 30일 연속으로 지키기', 'best_streak', 30, 9, null),
  badge('hours_10', '견습 학자', '누적 공부 10시간', 'study_minutes', 600, 2268, '2026-12-03'),
  badge('hours_100', '백 시간의 검', '누적 공부 100시간', 'study_minutes', 6000, 2268, null),
  badge('day_8h', '마라톤', '하루에 8시간 공부하기', 'best_day_minutes', 480, 412, null),
  badge('day_double', '한계 돌파', '하루 약속의 2배 이상 공부하기', 'best_day_percent', 200, 340, '2026-12-11'),
  badge('boss_1', '군주 사냥꾼', '시험의 군주를 처음으로 처치하기', 'bosses_defeated', 1, 1, '2026-12-12', true),
  badge('goal_1', '첫 정복', '목표를 처음으로 합격·달성으로 끝내기', 'goals_achieved', 1, 1, '2026-12-12', true),
  badge('level_10', '이름 있는 모험가', '레벨 10 도달', 'level', 10, 7, null),
];

/** Record books with fake data, to look at the cards without an account. */
export function RecordsPlayground() {
  const [overlay, setOverlay] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Pressable style={styles.btn} onPress={() => setOverlay(true)}>
        <Text style={styles.btnText}>업적 달성 연출</Text>
      </Pressable>
      <ConquestList conquests={FAKE_CONQUESTS} error={null} />
      <AchievementList achievements={FAKE_ACHIEVEMENTS} error={null} />
      {overlay ? (
        <AchievementOverlay earned={FAKE_ACHIEVEMENTS.filter((a) => a.isNew)} onClose={() => setOverlay(false)} />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 16, backgroundColor: '#efe6d4' },
  btn: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#a8875a' },
  btnText: { fontWeight: '800', color: '#1c140d' },
});
