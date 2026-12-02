import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { goalOpenOn } from '@rpg/api';
import { GoalItem } from '@/features/goals/GoalItem';
import { NewGoalForm } from '@/features/goals/NewGoalForm';
import { goalPlan } from '@/features/goals/plan';
import { useGoalBook } from '@/features/goals/useGoalBook';

export default function GoalsScreen() {
  const { book, error, refresh } = useGoalBook();

  if (!book) {
    return <Text style={styles.loading}>{error ?? '불러오는 중...'}</Text>;
  }
  const open = book.goals.filter((g) => goalOpenOn(g, book.localDay));
  const past = book.goals.filter((g) => !goalOpenOn(g, book.localDay));

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Text style={styles.intro}>
        목표마다 따로 정산합니다. 연속일은 모든 목표를 채운 날에만 이어지고, 딴짓 자유시간도 모든 목표를 채운 뒤부터입니다.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.heading}>내 목표</Text>
      {open.length === 0 ? <Text style={styles.muted}>아직 목표가 없어요.</Text> : null}
      {open.map((g) => (
        <GoalItem
          key={g.id}
          goal={g}
          plan={goalPlan(book.commitments, g.id, book.localDay)}
          localDay={book.localDay}
          onChanged={() => void refresh()}
        />
      ))}

      <Text style={styles.heading}>새 목표 추가</Text>
      <NewGoalForm localDay={book.localDay} minutesLeftInDay={book.minutesLeftInDay} onCreated={() => void refresh()} />

      {past.length > 0 ? (
        <View style={styles.past}>
          <Text style={styles.heading}>끝난 목표</Text>
          {past.map((g) => (
            <Text key={g.id} style={styles.muted}>
              {g.title} · {g.status === 'achieved' ? '합격·달성' : '그만둠'}
            </Text>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 12 },
  loading: { padding: 20 },
  intro: { opacity: 0.75, fontSize: 13 },
  heading: { fontSize: 16, fontWeight: '700', marginTop: 8 },
  muted: { opacity: 0.6 },
  error: { color: '#d33' },
  past: { gap: 4 },
});
