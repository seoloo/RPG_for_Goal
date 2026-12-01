import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBosses } from '@/features/boss/useBosses';
import { MilestoneOverlay } from '@/features/character/MilestoneOverlay';
import { useCharacter } from '@/features/character/useCharacter';
import { useMilestones } from '@/features/character/useMilestones';
import { useCompanions } from '@/features/collection/useCollection';
import { useActiveGoals } from '@/features/goals/useActiveGoals';
import { BossArena } from '@/features/raid/BossArena';
import { useRaidClock } from '@/features/raid/useRaidClock';
import { SettlementReveal } from '@/features/reveal/SettlementReveal';
import { useSettlementReveal } from '@/features/reveal/useSettlementReveal';
import { StudyControls } from '@/features/session/StudyControls';
import { useStudySession } from '@/features/session/useStudySession';
import { TodayCard } from '@/features/today/TodayCard';
import { useTodayStatus } from '@/features/today/useTodayStatus';

const LIVE_REFRESH_MS = 60_000;

export default function HomeScreen() {
  const { character, progress, error, refresh } = useCharacter();
  const milestones = useMilestones(character);
  const reveal = useSettlementReveal();
  const session = useStudySession();
  const today = useTodayStatus();
  const fighting = session.sessionId !== null;
  const bosses = useBosses(fighting ? LIVE_REFRESH_MS : undefined);
  const { goals, error: goalsError } = useActiveGoals();
  const level = character?.level ?? 1;
  const companions = useCompanions(level);
  const raid = useRaidClock({
    today: today.status,
    todayFetchedAt: today.fetchedAt,
    bosses: bosses.bosses,
    bossesFetchedAt: bosses.fetchedAt,
    activeGoalId: fighting ? session.goalId : null,
    level,
  });
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const arenaHeight = Math.max(440, Math.min(640, height * 0.64));

  return (
    <View style={styles.root}>
      <View style={{ height: arenaHeight }}>
        {character && progress ? (
          <BossArena
            character={character}
            progress={progress}
            view={raid}
            fighting={fighting}
            companions={companions}
            topInset={insets.top}
          />
        ) : (
          <Text style={styles.loading}>{error ?? '불러오는 중...'}</Text>
        )}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
        <StudyControls
          goals={goals}
          progress={today.status?.goals}
          activeGoalId={fighting ? session.goalId : null}
          onStart={(id) => void session.start(id).then(() => Promise.all([today.refresh(), bosses.refresh()]))}
          onEnd={() => void session.end().then(() => Promise.all([refresh(), today.refresh(), bosses.refresh()]))}
        />
        {session.error ? <Text style={styles.error}>{session.error}</Text> : null}
        {goalsError ? <Text style={styles.error}>{goalsError}</Text> : null}

        {today.status ? <TodayCard status={today.status} /> : null}
        {today.error ? <Text style={styles.error}>{today.error}</Text> : null}

        <View style={styles.links}>
          <Link href="/goals">목표 관리</Link>
          <Link href="/boss">보스전 계획</Link>
          <Link href="/shortcuts">단축어 설정</Link>
        </View>
      </ScrollView>

      {/* One full-screen scene at a time: the night's results first, then level-up / death. */}
      <SettlementReveal reveal={reveal.reveal} onClose={reveal.dismiss} />
      {reveal.reveal ? null : <MilestoneOverlay shown={milestones.current} onClose={milestones.dismiss} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#140f22' },
  loading: { color: '#fff', padding: 24, paddingTop: 80 },
  panel: { flex: 1, marginTop: -14, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: '#f5f1e8' },
  panelContent: { padding: 14, gap: 12 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  error: { color: '#d33' },
});
