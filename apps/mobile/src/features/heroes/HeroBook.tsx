import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { HERO_IDS, type HeroId } from '@rpg/core';
import { looksOf, newestLook } from '@/features/character/looks';
import { TileGrid } from '@/features/collection/TileGrid';
import { HeroDetail } from './HeroDetail';
import { HERO_INFO } from './heroInfo';
import { useHeroes, type HeroBookState } from './useHeroes';

function statusOf(id: HeroId, book: HeroBookState): string {
  const { roster, picksLeft } = book;
  const hero = roster.heroes.find((h) => h.id === id);
  if (roster.current === id) return `플레이 중 · Lv.${hero?.level ?? 1}`;
  if (roster.next === id) return `내일부터 · Lv.${hero?.level ?? 1}`;
  if (hero) return `Lv.${hero.level}`;
  if (roster.current === null) return '고를 수 있음';
  return picksLeft > 0 ? '열 수 있음' : '잠김';
}

function HeroTile({
  id,
  width,
  book,
  selected,
  onPress,
}: {
  id: HeroId;
  width: number;
  book: HeroBookState;
  selected: boolean;
  onPress: () => void;
}) {
  const { roster } = book;
  const hero = roster.heroes.find((h) => h.id === id);
  const owned = !!hero || roster.current === null;
  const playing = roster.current === id;
  const box = { width: width - INSET, height: width - INSET };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${HERO_INFO[id].name}, ${statusOf(id, book)}`}
      onPress={onPress}
      style={[styles.card, { width }, playing ? styles.cardPlaying : null, selected ? styles.cardSelected : null]}
    >
      <Image source={newestLook(looksOf(id), hero?.level ?? 1).image} style={[box, owned ? null : styles.locked]} resizeMode="contain" />
      <Text style={styles.name} numberOfLines={1}>
        {HERO_INFO[id].name}
      </Text>
      <Text style={[styles.status, playing ? styles.statusPlaying : null]} numberOfLines={1}>
        {statusOf(id, book)}
      </Text>
    </Pressable>
  );
}

function Summary({ book }: { book: HeroBookState }) {
  const { roster, totalLevel, picksLeft, nextUnlockAt } = book;
  if (roster.current === null) {
    return (
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>함께할 첫 캐릭터를 고르세요</Text>
        <Text style={styles.bannerText}>지금까지 쌓은 레벨, 경험치, HP를 그대로 이어받아요.</Text>
      </View>
    );
  }
  return (
    <View style={styles.summary}>
      <Text style={styles.summaryLine}>
        {roster.heroes.length} / {HERO_IDS.length} 해금 · 레벨 합 {totalLevel}
      </Text>
      <Text style={styles.summaryNote}>
        {picksLeft > 0
          ? `새 캐릭터를 ${picksLeft}명 열 수 있어요. 아래에서 골라 보세요.`
          : nextUnlockAt
            ? `레벨 합이 ${nextUnlockAt}이 되면 한 명 더 열려요. 캐릭터마다 레벨, HP, 경험치를 따로 키워요.`
            : '모든 캐릭터를 열었어요.'}
      </Text>
    </View>
  );
}

/** Every hero: the one playing now, the unlocked ones (each with its own level/HP/XP) and the locked ones. */
export function HeroBook() {
  const { state, error, busy, choose, unlock } = useHeroes();
  if (!state) return <Text>{error ?? '불러오는 중...'}</Text>;
  return <HeroBookView state={state} error={error} busy={busy} onChoose={choose} onUnlock={unlock} />;
}

export function HeroBookView({
  state,
  error,
  busy,
  onChoose,
  onUnlock,
}: {
  state: HeroBookState;
  error: string | null;
  busy: boolean;
  onChoose: (id: string) => Promise<boolean>;
  onUnlock: (id: string) => Promise<boolean>;
}) {
  const [picked, setPicked] = useState<HeroId | null>(null);
  const current = HERO_IDS.find((id) => id === state.roster.current);
  const selected = picked ?? current ?? HERO_IDS[0];
  return (
    <View style={styles.root}>
      <Summary book={state} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <HeroDetail
        key={selected}
        id={selected}
        book={state}
        busy={busy}
        onChoose={(id) => void onChoose(id)}
        onUnlock={(id) => void onUnlock(id)}
      />
      <TileGrid
        items={HERO_IDS}
        render={(id, w) => (
          <HeroTile key={id} id={id} width={w} book={state} selected={id === selected} onPress={() => setPicked(id)} />
        )}
      />
    </View>
  );
}

/** card padding + border on both sides */
const INSET = 2 * (6 + 2);

const styles = StyleSheet.create({
  root: { gap: 12 },
  summary: { gap: 2 },
  summaryLine: { fontWeight: '700' },
  summaryNote: { fontSize: 13, opacity: 0.75 },
  banner: { gap: 4, padding: 12, borderRadius: 12, backgroundColor: '#a8875a22' },
  bannerTitle: { fontSize: 15, fontWeight: '800' },
  bannerText: { fontSize: 13, opacity: 0.8 },
  error: { color: '#d33' },
  card: { borderWidth: 2, borderColor: '#8884', borderRadius: 12, padding: 6, alignItems: 'center', gap: 2 },
  cardPlaying: { borderColor: '#a8875a', backgroundColor: '#a8875a22' },
  cardSelected: { borderColor: '#e3c27a' },
  locked: { opacity: 0.4 },
  name: { fontSize: 12, fontWeight: '700' },
  status: { fontSize: 11, opacity: 0.7 },
  statusPlaying: { opacity: 1, fontWeight: '700', color: '#a8875a' },
});
