import { useEffect, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { Goal } from '@rpg/api';
import { api } from '@/lib/api';
import { useCharacter } from '@/features/character/useCharacter';
import { useStudySession } from '@/features/session/useStudySession';

export default function HomeScreen() {
  const { character, progress, error, refresh } = useCharacter();
  const session = useStudySession();
  const [goals, setGoals] = useState<Goal[]>([]);

  useEffect(() => {
    void api.goals.list().then((g) => setGoals(g.filter((x) => x.status === 'active')));
  }, []);

  const goal = goals[0];
  const minutes = Math.floor(session.creditedSeconds / 60);

  return (
    <View style={styles.root}>
      {character && progress ? (
        <View style={styles.card}>
          <Text style={styles.big}>Lv.{character.level}</Text>
          <Text>HP {character.hp} / {character.maxHp}</Text>
          <Text>XP {progress.xpIntoLevel} / {progress.xpForLevel}</Text>
          <Text>연속 {character.streak}일 · 사망 {character.deaths}회</Text>
        </View>
      ) : (
        <Text>{error ?? '불러오는 중...'}</Text>
      )}

      {goal ? (
        session.sessionId ? (
          <View style={styles.card}>
            <Text style={styles.big}>{minutes}분 인정됨</Text>
            <Text>앱을 벗어나면 시간이 인정되지 않고 HP가 깎입니다.</Text>
            <Button title="공부 종료" onPress={() => void session.end().then(refresh)} />
          </View>
        ) : (
          <Button title={`'${goal.title}' 공부 시작`} onPress={() => void session.start(goal.id)} />
        )
      ) : (
        <Link href="/goals">목표를 먼저 만들어 주세요</Link>
      )}
      {session.error ? <Text style={styles.error}>{session.error}</Text> : null}
      <Link href="/collection">수집 도감</Link>
      <Link href="/goals">목표 관리</Link>
      <Link href="/shortcuts">단축어 설정</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 20, gap: 16 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 4 },
  big: { fontSize: 24, fontWeight: '700' },
  error: { color: '#d33' },
});
