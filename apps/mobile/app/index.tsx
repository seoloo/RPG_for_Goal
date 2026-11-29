import { Button, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { BossCard } from '@/features/boss/BossCard';
import { useBosses } from '@/features/boss/useBosses';
import { CharacterCard } from '@/features/character/CharacterCard';
import { MilestoneOverlay } from '@/features/character/MilestoneOverlay';
import { useCharacter } from '@/features/character/useCharacter';
import { useMilestones } from '@/features/character/useMilestones';
import { useActiveGoals } from '@/features/goals/useActiveGoals';
import { SettlementReveal } from '@/features/reveal/SettlementReveal';
import { useSettlementReveal } from '@/features/reveal/useSettlementReveal';
import { BattleScene } from '@/features/scene/BattleScene';
import { sceneTarget } from '@/features/scene/sceneTarget';
import { useStudySession } from '@/features/session/useStudySession';
import { TodayCard } from '@/features/today/TodayCard';
import { useTodayStatus } from '@/features/today/useTodayStatus';

export default function HomeScreen() {
  const { character, progress, error, refresh } = useCharacter();
  const milestones = useMilestones(character);
  const reveal = useSettlementReveal();
  const session = useStudySession();
  const today = useTodayStatus();
  const { bosses } = useBosses();
  const { goals, error: goalsError } = useActiveGoals();

  const goal = goals[0];
  const fighting = session.sessionId !== null;

  return (
    <ScrollView contentContainerStyle={styles.root}>
      {character && progress ? (
        <>
          <BattleScene
            character={character}
            target={sceneTarget(bosses, fighting)}
            fighting={fighting}
            creditedSeconds={session.creditedSeconds}
          />
          <Link href="/character" asChild>
            <Pressable accessibilityRole="link">
              <CharacterCard character={character} progress={progress} showImage={false} />
            </Pressable>
          </Link>
        </>
      ) : (
        <Text>{error ?? '불러오는 중...'}</Text>
      )}

      {goal ? (
        fighting ? (
          <View style={styles.card}>
            <Text>앱을 벗어나면 시간이 인정되지 않고 HP가 깎입니다.</Text>
            <Button
              title="공부 종료"
              onPress={() => void session.end().then(() => Promise.all([refresh(), today.refresh()]))}
            />
          </View>
        ) : (
          <Button title={`'${goal.title}' 공부 시작 (전투 개시)`} onPress={() => void session.start(goal.id)} />
        )
      ) : (
        <Link href="/goals">목표를 먼저 만들어 주세요</Link>
      )}
      {session.error ? <Text style={styles.error}>{session.error}</Text> : null}
      {goalsError ? <Text style={styles.error}>{goalsError}</Text> : null}

      {today.status ? <TodayCard status={today.status} /> : null}
      {today.error ? <Text style={styles.error}>{today.error}</Text> : null}
      {bosses
        ?.filter((b) => b.status === 'active')
        .map((b) => (
          <Link key={b.goalId} href="/boss" asChild>
            <Pressable accessibilityRole="link">
              <BossCard boss={b} compact />
            </Pressable>
          </Link>
        ))}

      <Link href="/character">캐릭터</Link>
      <Link href="/boss">보스전</Link>
      <Link href="/report">주간 리포트</Link>
      <Link href="/collection">수집 도감</Link>
      <Link href="/goals">목표 관리</Link>
      <Link href="/shortcuts">단축어 설정</Link>

      {/* One full-screen scene at a time: the night's results first, then level-up / death. */}
      <SettlementReveal reveal={reveal.reveal} onClose={reveal.dismiss} />
      {reveal.reveal ? null : <MilestoneOverlay shown={milestones.current} onClose={milestones.dismiss} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 14 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 8 },
  error: { color: '#d33' },
});
