import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CollectibleCard } from '@/features/collection/CollectibleCard';
import { useCollection } from '@/features/collection/useCollection';

export default function CollectionScreen() {
  const { entries, owned, total, error } = useCollection();

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Text style={styles.summary}>
        {owned} / {total} 수집 · 목표를 달성한 날마다 1회 뽑기
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {entries ? (
        <View style={styles.grid}>
          {entries.map((e) => (
            <CollectibleCard key={e.id} entry={e} />
          ))}
        </View>
      ) : error ? null : (
        <Text>불러오는 중...</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 12 },
  summary: { fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { color: '#d33' },
});
