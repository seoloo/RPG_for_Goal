import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BossBook } from '@/features/collection/BossBook';
import { CollectibleCard } from '@/features/collection/CollectibleCard';
import { TileGrid } from '@/features/collection/TileGrid';
import { useCollection } from '@/features/collection/useCollection';
import { HeroBook } from '@/features/heroes/HeroBook';
import { AchievementBook } from '@/features/records/AchievementBook';
import { ConquestBook } from '@/features/records/ConquestBook';

type Book = 'heroes' | 'pets' | 'bosses' | 'conquests' | 'achievements';

const BOOKS: readonly { id: Book; label: string }[] = [
  { id: 'heroes', label: '캐릭터' },
  { id: 'pets', label: '동료' },
  { id: 'bosses', label: '보스' },
  { id: 'conquests', label: '정복' },
  { id: 'achievements', label: '업적' },
];

export default function CollectionScreen() {
  const { entries, owned, total, error } = useCollection();
  const [book, setBook] = useState<Book>('heroes');

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {BOOKS.map((b) => {
          const on = b.id === book;
          return (
            <Pressable
              key={b.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setBook(b.id)}
              style={[styles.tab, on ? styles.tabOn : null]}
            >
              <Text style={[styles.tabText, on ? styles.tabTextOn : null]}>{b.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {book === 'achievements' ? (
        <AchievementBook />
      ) : book === 'conquests' ? (
        <ConquestBook />
      ) : book === 'bosses' ? (
        <BossBook />
      ) : book === 'heroes' ? (
        <HeroBook />
      ) : (
        <>
          <Text style={styles.summary}>
            {owned} / {total} 수집 · 목표를 달성한 날마다 1회 뽑기
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {entries ? (
            <TileGrid items={entries} render={(e, w) => <CollectibleCard key={e.id} entry={e} width={w} />} />
          ) : error ? null : (
            <Text>불러오는 중...</Text>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 12 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1.5, borderColor: '#a8875a', alignItems: 'center' },
  tabOn: { backgroundColor: '#a8875a' },
  tabText: { fontWeight: '700', color: '#a8875a' },
  tabTextOn: { color: '#1c140d' },
  summary: { fontWeight: '600' },
  error: { color: '#d33' },
});
