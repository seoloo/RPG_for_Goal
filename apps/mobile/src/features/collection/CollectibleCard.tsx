import { Image, StyleSheet, Text, View } from 'react-native';
import type { CollectionEntry } from '@rpg/api';
import { RARITY_COLOR, RARITY_LABEL, collectibleImage } from '@/features/art/images';

/** One collection slot. Items not obtained yet show as a dark silhouette with no name. */
export function CollectibleCard({ entry }: { entry: CollectionEntry }) {
  const obtained = entry.count > 0;
  const image = collectibleImage(entry.id);
  const color = RARITY_COLOR[entry.rarity];

  return (
    <View style={[styles.card, { borderColor: obtained ? color : '#8884' }]}>
      {image ? (
        <Image
          source={image}
          style={[styles.image, obtained ? null : styles.silhouette]}
          resizeMode="contain"
          accessibilityLabel={obtained ? entry.name : '아직 얻지 못한 수집품'}
        />
      ) : (
        <View style={[styles.image, styles.missing]}>
          <Text style={styles.missingText}>?</Text>
        </View>
      )}
      <Text style={[styles.rarity, { color }]}>{RARITY_LABEL[entry.rarity]}</Text>
      <Text style={styles.name} numberOfLines={1}>
        {obtained ? entry.name : '???'}
      </Text>
      {entry.count > 1 ? <Text style={styles.count}>×{entry.count}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '31%', borderWidth: 2, borderRadius: 12, padding: 6, alignItems: 'center', gap: 2 },
  image: { width: '100%', aspectRatio: 1 },
  silhouette: { tintColor: '#000', opacity: 0.35 },
  missing: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#8882', borderRadius: 8 },
  missingText: { fontSize: 32, opacity: 0.5 },
  rarity: { fontSize: 11, fontWeight: '700' },
  name: { fontSize: 13, fontWeight: '600' },
  count: { position: 'absolute', top: 6, right: 8, fontSize: 12, fontWeight: '700' },
});
