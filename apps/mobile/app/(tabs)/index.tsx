import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBosses } from '@/features/boss/useBosses';
import { MilestoneOverlay } from '@/features/character/MilestoneOverlay';
import { useCharacter } from '@/features/character/useCharacter';
import { useMilestones } from '@/features/character/useMilestones';
import { useCompanions } from '@/features/collection/useCollection';
import { DetoxCard } from '@/features/detox/DetoxCard';
import { useActiveGoals } from '@/features/goals/useActiveGoals';
import { PowerSaveScreen } from '@/features/power/PowerSaveScreen';
import { usePowerSave } from '@/features/power/usePowerSave';
import { BossArena } from '@/features/raid/BossArena';
import { useRaidClock } from '@/features/raid/useRaidClock';
import { SettlementReveal } from '@/features/reveal/SettlementReveal';
import { useSettlementReveal } from '@/features/reveal/useSettlementReveal';
import { pickGoal } from '@/features/session/pickGoal';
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
  const { goals, error: goalsError } = useActiveGoals(today.status?.localDay);
  // Back from the boss tab or the goal screen: a goal or boss may have just been added.
  const refreshToday = today.refresh;
  const refreshBosses = bosses.refresh;
  useFocusEffect(
    useCallback(() => {
      void refreshToday();
      void refreshBosses();
    }, [refreshToday, refreshBosses]),
  );
  // The goal picked on this screen; its daily boss and exam boss are the ones in the arena.
  const [picked, setPicked] = useState<string | null>(null);
  const focusGoalId = pickGoal(goals, today.status?.goals, picked);
  const level = character?.level ?? 1;
  const companions = useCompanions(level);
  const raid = useRaidClock({
    today: today.status,
    todayFetchedAt: today.fetchedAt,
    bosses: bosses.bosses,
    bossesFetchedAt: bosses.fetchedAt,
    activeGoalId: fighting ? session.goalId : null,
    focusGoalId,
    level,
  });
  const power = usePowerSave(fighting);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // A bit under 60% of the screen: the study button and today's card stay in view on a phone.
  const arenaHeight = Math.max(400, Math.min(600, height * 0.58));

  return (
    <View
      style={styles.root}
      onStartShouldSetResponderCapture={() => {
        power.poke();
        return false;
      }}
    >
      <View style={{ height: arenaHeight }}>
        {/* Power save unmounts the raid: nothing animates or repaints under the black screen. */}
        {power.asleep ? null : character && progress ? (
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
          bosses={bosses.bosses}
          activeGoalId={fighting ? session.goalId : null}
          selectedGoalId={focusGoalId}
          onSelect={setPicked}
          onStart={(id) => void session.start(id).then(() => Promise.all([today.refresh(), bosses.refresh()]))}
          onEnd={() => void session.end().then(() => Promise.all([refresh(), today.refresh(), bosses.refresh()]))}
        />
        {fighting ? (
          <Pressable onPress={power.sleep} accessibilityRole="button" style={styles.powerSave}>
            <Text style={styles.powerSaveText}>🌙 절전 모드 켜기 · 1분간 터치가 없으면 자동으로 켜져요</Text>
          </Pressable>
        ) : null}
        {session.error ? <Text style={styles.error}>{session.error}</Text> : null}
        {goalsError ? <Text style={styles.error}>{goalsError}</Text> : null}

        {today.status ? <TodayCard status={today.status} /> : null}
        {today.error ? <Text style={styles.error}>{today.error}</Text> : null}

        <DetoxCard />

        <View style={styles.links}>
          <Link href="/goals">목표 관리</Link>
          <Link href="/boss">보스 추가·계획</Link>
          <Link href="/shortcuts">단축어 설정</Link>
        </View>
      </ScrollView>

      <PowerSaveScreen visible={power.asleep} view={raid} onWake={power.wake} />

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
  powerSave: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#1f1a2e' },
  powerSaveText: { color: '#e5e7eb', fontSize: 12, fontWeight: '700' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  error: { color: '#d33' },
});
