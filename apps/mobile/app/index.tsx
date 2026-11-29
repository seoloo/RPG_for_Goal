import { useEffect, useState } from 'react';
import { Button, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { Goal } from '@rpg/api';
import { api } from '@/lib/api';
import { BossCard } from '@/features/boss/BossCard';
import { useBosses } from '@/features/boss/useBosses';
import { CharacterCard } from '@/features/character/CharacterCard';
import { MilestoneOverlay } from '@/features/character/MilestoneOverlay';
import { useCharacter } from '@/features/character/useCharacter';
import { useMilestones } from '@/features/character/useMilestones';
import { useStudySession } from '@/features/session/useStudySession';
import { TodayCard } from '@/features/today/TodayCard';
import { useTodayStatus } from '@/features/today/useTodayStatus';

export default function HomeScreen() {
  const { character, progress, error, refresh } = useCharacter();
  const milestones = useMilestones(character);
  const session = useStudySession();
  const today = useTodayStatus();
  const { bosses } = useBosses();
  const [goals, setGoals] = useState<Goal[]>([]);

  useEffect(() => {
    void api.goals.list().then((g) => setGoals(g.filter((x) => x.status === 'active')));
  }, []);

  const goal = goals[0];
  const minutes = Math.floor(session.creditedSeconds / 60);

  return (
    <ScrollView contentContainerStyle={styles.root}>
      {character && progress ? (
        <Link href="/character" asChild>
          <Pressable accessibilityRole="link">
            <CharacterCard character={character} progress={progress} />
          </Pressable>
        </Link>
      ) : (
        <Text>{error ?? '불러오는 중...'}</Text>
      )}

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

      {goal ? (
        session.sessionId ? (
          <View style={styles.card}>
            <Text style={styles.big}>{minutes}분 인정됨</Text>
            <Text>앱을 벗어나면 시간이 인정되지 않고 HP가 깎입니다.</Text>
            <Button title="공부 종료" onPress={() => void session.end().then(() => Promise.all([refresh(), today.refresh()]))} />
          </View>
        ) : (
          <Button title={`'${goal.title}' 공부 시작`} onPress={() => void session.start(goal.id)} />
        )
      ) : (
        <Link href="/goals">목표를 먼저 만들어 주세요</Link>
      )}
      {session.error ? <Text style={styles.error}>{session.error}</Text> : null}
      <Link href="/character">캐릭터</Link>
      <Link href="/boss">보스전</Link>
      <Link href="/report">주간 리포트</Link>
      <Link href="/collection">수집 도감</Link>
      <Link href="/goals">목표 관리</Link>
      <Link href="/shortcuts">단축어 설정</Link>

      <MilestoneOverlay shown={milestones.current} onClose={milestones.dismiss} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, gap: 16 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 4 },
  big: { fontSize: 24, fontWeight: '700' },
  error: { color: '#d33' },
});
