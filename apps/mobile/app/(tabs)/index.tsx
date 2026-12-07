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
import { HomeHud } from '@/features/home/HomeHud';
import { HomePanel, type PanelTab } from '@/features/home/HomePanel';
import { HomeRails } from '@/features/home/HomeRails';
import { QuestDock } from '@/features/home/QuestDock';
import { PowerSaveScreen } from '@/features/power/PowerSaveScreen';
import { usePowerSave } from '@/features/power/usePowerSave';
import { BossArena } from '@/features/raid/BossArena';
import { useRaidClock } from '@/features/raid/useRaidClock';
import { SettlementReveal } from '@/features/reveal/SettlementReveal';
import { useSettlementReveal } from '@/features/reveal/useSettlementReveal';
import { pickGoal } from '@/features/session/pickGoal';
import { useStudySession } from '@/features/session/useStudySession';
import { C, G } from '@/features/theme/theme';
import { useTodayStatus } from '@/features/today/useTodayStatus';

const LIVE_REFRESH_MS = 60_000;
const HUD_HEIGHT = 64;
/**
 * Empty strip between the status bar and the top bar: iOS home-screen apps
 * blur and dim the content right under the status bar, so nothing sits there.
 */
const TOP_AIR = 18;
/** The field never gets shorter than this: rails, nameplate, actors and the dock all fit. */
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
  const insets = useSafeAreaInsets();
  const [rootHeight, setRootHeight] = useState(0);
  const top = insets.top + TOP_AIR;
  const panelHeight = Math.max(PANEL_MIN, Math.min(PANEL_MAX, rootHeight - HUD_HEIGHT - top - MIN_FIELD));

  const questGoal = today.status?.goals.find((g) => g.goalId === (fighting ? session.goalId : focusGoalId));
  const front = raid.front;
  const questRatio =
    front?.kind === 'daily'
      ? 1 - front.hp / Math.max(1, front.hpMax)
      : questGoal && questGoal.targetMinutes > 0
        ? Math.min(1, questGoal.studiedMinutes / questGoal.targetMinutes)
        : 0;
  const focusBoss = bosses.bosses?.find((b) => b.status === 'active' && (!focusGoalId || b.goalId === focusGoalId));
  const raidBadge = focusBoss ? (focusBoss.daysLeft > 0 ? `D-${focusBoss.daysLeft}` : 'D-Day') : null;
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
      {character && progress ? (
        <HomeHud character={character} progress={progress} studiedToday={studiedToday} topInset={top} />
      ) : (
        <View style={{ height: HUD_HEIGHT + top, paddingTop: top }}>
          <Text style={styles.loading}>{error ?? '불러오는 중...'}</Text>
        </View>
      )}

      <View style={styles.field}>
        {/* Power save unmounts the raid: nothing animates or repaints under the black screen. */}
        {power.asleep || !character || !progress ? null : (
          <BossArena
            character={character}
            progress={progress}
            view={raid}
            fighting={fighting}
            companions={companions}
            overlay={<HomeRails raidBadge={raidBadge} detoxOn={detox.detox !== null} onDetox={() => setTab('detox')} />}
            dock={questGoal ? <QuestDock goal={questGoal} ratio={questRatio} /> : null}
          />
        )}
      </View>

      <View style={{ height: panelHeight }}>
        <HomePanel
          tab={tab}
          onTab={setTab}
          goals={goals}
          today={today.status}
          bosses={bosses.bosses}
          detox={detox}
          activeGoalId={fighting ? session.goalId : null}
          selectedGoalId={focusGoalId}
          onSelect={setPicked}
          onStart={(id) => void session.start(id).then(() => Promise.all([today.refresh(), bosses.refresh()]))}
          onEnd={() => void session.end().then(() => Promise.all([refresh(), today.refresh(), bosses.refresh()]))}
          onPowerSave={power.sleep}
          errors={[session.error, goalsError, today.error]}
        />
      </View>

      <PowerSaveScreen visible={power.asleep} view={raid} onWake={power.wake} />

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
