import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { chooseLook, looksOf, newestLook, useLook, type Look } from '@/features/character/looks';
import { TileGrid } from '@/features/collection/TileGrid';

function LookTile({ look, width, open, worn, onPick }: { look: Look; width: number; open: boolean; worn: boolean; onPick: () => void }) {
  const box = { width: width - INSET, height: width - INSET };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: worn, disabled: !open }}
      accessibilityLabel={open ? `${look.name} 입기` : `${look.name}, Lv.${look.level}에 열림`}
      disabled={!open || worn}
      onPress={onPick}
      style={[styles.card, { width }, worn ? styles.cardWorn : null]}
    >
      <Image source={look.image} style={[box, open ? null : styles.silhouette]} resizeMode="contain" />
      <Text style={styles.name} numberOfLines={1}>
        {open ? look.name : '???'}
      </Text>
      <Text style={[styles.state, worn ? styles.stateWorn : null]} numberOfLines={1}>
        {worn ? '입는 중' : open ? `Lv.${look.level} · 입기` : `Lv.${look.level}에 열림`}
      </Text>
    </Pressable>
  );
}

/**
 * The looks of the hero playing now: the ones its level has opened can be worn
 * again, the rest show as silhouettes. Per device, cosmetic only.
 */
export function LookPicker({ heroId, level }: { heroId: string | null; level: number }) {
  const looks = looksOf(heroId);
  const worn = useLook(heroId, level);
  const newest = newestLook(looks, level);
  return (
    <View style={styles.root}>
      <Text style={styles.note}>열린 모습은 눌러서 다시 입을 수 있어요. 이 기기에만 저장돼요.</Text>
      <TileGrid
        items={looks}
        render={(l, w) => (
          <LookTile
            key={l.level}
            look={l}
            width={w}
            open={l.level <= level}
            worn={l.level === worn.level}
            onPick={() => chooseLook(heroId, l.level, level)}
          />
        )}
      />
      {worn.level !== newest.level ? (
        <Pressable accessibilityRole="button" onPress={() => chooseLook(heroId, null, level)} style={styles.reset}>
          <Text style={styles.resetText}>최신 모습으로 돌아가기 ({newest.name})</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** card padding + border on both sides */
const INSET = 2 * (6 + 2);

const styles = StyleSheet.create({
  root: { gap: 8 },
  note: { opacity: 0.7, fontSize: 13 },
  card: { borderWidth: 2, borderColor: '#8884', borderRadius: 12, padding: 6, alignItems: 'center', gap: 2 },
  cardWorn: { borderColor: '#a8875a', backgroundColor: '#a8875a22' },
  silhouette: { tintColor: '#000', opacity: 0.35 },
  name: { fontSize: 13, fontWeight: '700' },
  state: { fontSize: 11, opacity: 0.7 },
  stateWorn: { opacity: 1, fontWeight: '700', color: '#a8875a' },
  reset: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#a8875a',
  },
  resetText: { fontWeight: '700', color: '#a8875a' },
});
