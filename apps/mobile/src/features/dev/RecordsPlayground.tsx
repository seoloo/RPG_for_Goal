import { ScrollView, StyleSheet } from 'react-native';
import type { Conquest } from '@rpg/api';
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

/** Record books with fake data, to look at the cards without an account. */
export function RecordsPlayground() {
  return (
    <ScrollView contentContainerStyle={styles.root}>
      <ConquestList conquests={FAKE_CONQUESTS} error={null} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 12, backgroundColor: '#efe6d4' },
});
