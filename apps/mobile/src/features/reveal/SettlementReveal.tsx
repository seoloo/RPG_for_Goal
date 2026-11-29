import { useEffect, useRef } from 'react';
import { Animated, Button, Image, Modal, StyleSheet, Text, View } from 'react-native';
import type { CollectionEntry, StatEvent } from '@rpg/api';
import { RARITY_COLOR, RARITY_LABEL, collectibleImage } from '@/features/art/images';
import { eventLabel } from '@/features/character/eventLabels';
import { NATIVE } from '@/features/scene/motion';
import type { Reveal } from './useSettlementReveal';

const STAGGER_MS = 350;

function useEntrance(index: number) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(300 + index * STAGGER_MS),
      Animated.spring(v, { toValue: 1, friction: 6, useNativeDriver: NATIVE }),
    ]).start();
  }, [v, index]);
  return v;
}

function ResultRow({ event, index }: { event: StatEvent; index: number }) {
  const v = useEntrance(index);
  const good = event.reason !== 'day_fail';
  return (
    <Animated.View
      style={[
        styles.row,
        { opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }] },
      ]}
    >
      <Text style={styles.rowMark}>{good ? '✓' : '✗'}</Text>
      <Text style={styles.rowLabel}>{eventLabel(event.reason)}</Text>
      <Text style={styles.rowDelta}>
        {event.xpDelta !== 0 ? `XP ${event.xpDelta > 0 ? '+' : ''}${event.xpDelta} ` : ''}
        {event.hpDelta !== 0 ? `HP ${event.hpDelta > 0 ? '+' : ''}${event.hpDelta}` : ''}
      </Text>
    </Animated.View>
  );
}

function ItemPop({ item, index }: { item: CollectionEntry; index: number }) {
  const v = useEntrance(index);
  const image = collectibleImage(item.id);
  const color = RARITY_COLOR[item.rarity];
  return (
    <Animated.View
      style={[
        styles.item,
        { borderColor: color, shadowColor: color, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] },
      ]}
    >
      {image ? <Image source={image} style={styles.itemImage} resizeMode="contain" accessibilityLabel={item.name} /> : null}
      <Text style={[styles.itemRarity, { color }]}>{RARITY_LABEL[item.rarity]}</Text>
      <Text style={styles.itemName}>{item.name}</Text>
    </Animated.View>
  );
}

/** "While you were away" scene: settlement results and new collectibles, revealed one by one. */
export function SettlementReveal({ reveal, onClose }: { reveal: Reveal | null; onClose: () => void }) {
  if (!reveal) return null;
  const n = reveal.events.length;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <Text style={styles.title}>정산 결과</Text>
          {reveal.events.map((e, i) => (
            <ResultRow key={`${e.occurredAt}-${i}`} event={e} index={i} />
          ))}
          {reveal.newItems.length > 0 ? <Text style={styles.subtitle}>새로 얻은 수집품</Text> : null}
          <View style={styles.items}>
            {reveal.newItems.map((item, i) => (
              <ItemPop key={item.id} item={item} index={n + i} />
            ))}
          </View>
          <View style={styles.button}>
            <Button title="확인" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10, 12, 30, 0.9)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  panel: { width: '100%', maxWidth: 380, gap: 10 },
  title: { color: '#fcd34d', fontSize: 28, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  subtitle: { color: '#fff', fontWeight: '800', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: '#ffffff14' },
  rowMark: { color: '#fff', fontWeight: '900', width: 18 },
  rowLabel: { color: '#fff', flex: 1, fontWeight: '600' },
  rowDelta: { color: '#fff', fontVariant: ['tabular-nums'] },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  item: {
    width: 110,
    alignItems: 'center',
    padding: 8,
    borderWidth: 2,
    borderRadius: 12,
    backgroundColor: '#ffffff10',
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  itemImage: { width: 90, height: 90 },
  itemRarity: { fontSize: 11, fontWeight: '800' },
  itemName: { color: '#fff', fontWeight: '700', fontSize: 13 },
  button: { marginTop: 10 },
});
