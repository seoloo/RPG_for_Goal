import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBosses } from '@/features/boss/useBosses';
import { MilestoneOverlay } from '@/features/character/MilestoneOverlay';
import { useCharacter } from '@/features/character/useCharacter';
import { useMilestones } from '@/features/character/useMilestones';
import { useCompanions } from '@/features/collection/useCollection';
import { useDetox } from '@/features/detox/useDetox';
import { useActiveGoals } from '@/features/goals/useActiveGoals';
import { HomeHud, HUD_HEIGHT, hudFrame } from '@/features/home/HomeHud';
import { HomePanel, type PanelTab } from '@/features/home/HomePanel';
import { PowerSaveScreen } from '@/features/power/PowerSaveScreen';
import { usePowerSave } from '@/features/power/usePowerSave';
import { BossArena } from '@/features/raid/BossArena';
import { useRaidClock } from '@/features/raid/useRaidClock';
import { ReadingScreen } from '@/features/reading/ReadingScreen';
import { SettlementReveal } from '@/features/reveal/SettlementReveal';
import { useSettlementReveal } from '@/features/reveal/useSettlementReveal';
import { pickGoal } from '@/features/session/pickGoal';
import { useStudySession } from '@/features/session/useStudySession';
import { C, G } from '@/features/theme/theme';
import { useTodayStatus } from '@/features/today/useTodayStatus';

const LIVE_REFRESH_MS = 60_000;
/** The field never gets shorter than this: the nameplate and the actors fit. */
const MIN_FIELD = 360;
/**
 * Tabs plus two 62px rows: the rest of the list scrolls, so the field keeps
 * the height a third row would take.
 */
const PANEL_MAX = 196;
const PANEL_MIN = 150;

export default function HomeScreen() {
  const { character, progress, error, refresh } = useCharacter();
  const milestones = useMilestones(character);
  const reveal = useSettlementReveal();
  const session = useStudySession();
  const today = useTodayStatus();
  const detox = useDetox();
  const fighting = session.sessionId !== null;
  const bosses = useBosses(fighting ? LIVE_REFRESH_MS : undefined);
  const { goals, resting, error: goalsError } = useActiveGoals(today.status?.localDay);
  // Back from the boss tab, the goal screen or the collection: a goal, boss or hero may have just changed.
  const refreshToday = today.refresh;
  const refreshBosses = bosses.refresh;
  useFocusEffect(
    useCallback(() => {
      void refresh();
      void refreshToday();
      void refreshBosses();
    }, [refresh, refreshToday, refreshBosses]),
  );
  // The goal picked on this screen; its daily boss and exam boss are the ones in the arena.
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<PanelTab>('today');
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
  // Reading mode: a dark timer over a running session (the session itself is unchanged).
  const [readingAt, setReadingAt] = useState<number | null>(null);
  const reading = fighting && readingAt !== null;
  if (!fighting && readingAt !== null) setReadingAt(null);
  const readingGoal = today.status?.goals.find((g) => g.goalId === session.goalId) ?? null;
  const insets = useSafeAreaInsets();
  const [rootHeight, setRootHeight] = useState(0);
  // measured, since on the web the top gap comes from CSS env()
  const [hudHeight, setHudHeight] = useState(HUD_HEIGHT + insets.top);
  const panelHeight = Math.max(PANEL_MIN, Math.min(PANEL_MAX, rootHeight - hudHeight - MIN_FIELD));

  const studiedToday = today.status ? today.status.goals.reduce((sum, g) => sum + g.studiedMinutes, 0) : null;

  return (
    <View
      style={styles.root}
      onLayout={(e) => setRootHeight(e.nativeEvent.layout.height)}
      onStartShouldSetResponderCapture={() => {
        power.poke();
        return false;
      }}
    >
      <View onLayout={(e) => setHudHeight(e.nativeEvent.layout.height)}>
        {character && progress ? (
          <HomeHud character={character} progress={progress} studiedToday={studiedToday} safeTop={insets.top} />
        ) : (
          <View style={hudFrame(insets.top)}>
            <Text style={styles.loading}>{error ?? '불러오는 중...'}</Text>
          </View>
        )}
      </View>

      <View style={styles.field}>
        {/* Power save unmounts the raid: nothing animates or repaints under the black screen. */}
        {power.asleep || reading || !character || !progress ? null : (
          <BossArena
            character={character}
            progress={progress}
            view={raid}
            fighting={fighting}
            companions={companions}
            onPowerSave={power.sleep}
            onRead={() => setReadingAt(Date.now())}
          />
        )}
      </View>

      <View style={{ height: panelHeight }}>
        <HomePanel
          tab={tab}
          onTab={setTab}
          goals={goals}
          resting={resting}
          today={today.status}
          bosses={bosses.bosses}
          detox={detox}
          activeGoalId={fighting ? session.goalId : null}
          selectedGoalId={focusGoalId}
          onSelect={setPicked}
          onStart={(id) => void session.start(id).then(() => Promise.all([today.refresh(), bosses.refresh()]))}
          onEnd={() => void session.end().then(() => Promise.all([refresh(), today.refresh(), bosses.refresh()]))}
          errors={[session.error, goalsError, today.error]}
        />
      </View>

      <PowerSaveScreen visible={power.asleep && !reading} view={raid} onWake={power.wake} />
      {reading && readingAt !== null ? (
        <ReadingScreen
          startedAt={readingAt}
          goal={readingGoal}
          todayMinutes={raid.today.studiedMinutes}
          onExit={() => setReadingAt(null)}
          onEnd={() => {
            setReadingAt(null);
            void session.end().then(() => Promise.all([refresh(), today.refresh(), bosses.refresh()]));
          }}
        />
      ) : null}

      {/* One full-screen scene at a time: the night's results first, then level-up / death. */}
      <SettlementReveal reveal={reveal.reveal} onClose={reveal.dismiss} />
      {reveal.reveal ? null : <MilestoneOverlay shown={milestones.current} onClose={milestones.dismiss} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  field: { flex: 1, minHeight: MIN_FIELD - 60 },
  loading: { color: C.text, padding: G.edge },
});
