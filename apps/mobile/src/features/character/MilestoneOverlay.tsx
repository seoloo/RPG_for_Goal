import { useEffect, useRef } from 'react';
import { Animated, Button, Image, Modal, StyleSheet, Text, View } from 'react-native';
import { BALANCE, characterStage } from '@rpg/core';
import { DEAD_CHARACTER, characterImage } from '@/features/art/images';
import type { ShownMilestone } from './useMilestones';

/** Full-screen level-up / death scene. Purely visual; the server already applied the change. */
export function MilestoneOverlay({ shown, onClose }: { shown: ShownMilestone | null; onClose: () => void }) {
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!shown) return;
    scale.setValue(0.6);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [shown, scale, opacity]);

  if (!shown) return null;
  const m = shown.milestone;
  const death = m.kind === 'death';

  const image = death ? DEAD_CHARACTER : characterImage(characterStage(m.to));
  const title = death ? '쓰러졌습니다' : '레벨 업!';
  const lines: string[] = death
    ? [
        shown.xpLost !== null ? `XP ${shown.xpLost.toLocaleString()} 잃음` : '모은 XP의 일부를 잃었습니다',
        '연속일 초기화 · HP 절반으로 부활',
        '수집품은 그대로 남아 있습니다.',
      ]
    : [
        `Lv.${m.from} → Lv.${m.to}`,
        `최대 HP +${BALANCE.maxHpPerLevel * (m.to - m.from)}`,
        ...(characterStage(m.to) > characterStage(m.from) ? ['모습이 바뀌었습니다!'] : []),
      ];

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={[styles.backdrop, death ? styles.backdropDeath : styles.backdropLevel]}>
        <Animated.View style={[styles.panel, { opacity, transform: [{ scale }] }]}>
          <Image source={image} style={styles.image} resizeMode="contain" accessibilityLabel={title} />
          <Text style={[styles.title, death ? styles.titleDeath : styles.titleLevel]}>{title}</Text>
          {lines.map((l) => (
            <Text key={l} style={styles.line}>
              {l}
            </Text>
          ))}
          <View style={styles.button}>
            <Button title="확인" onPress={onClose} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  backdropLevel: { backgroundColor: 'rgba(20, 30, 60, 0.85)' },
  backdropDeath: { backgroundColor: 'rgba(40, 0, 0, 0.88)' },
  panel: { width: '100%', maxWidth: 360, alignItems: 'center', gap: 6 },
  image: { width: 240, height: 240 },
  title: { fontSize: 32, fontWeight: '900' },
  titleLevel: { color: '#fcd34d' },
  titleDeath: { color: '#fca5a5' },
  line: { color: '#fff', fontSize: 16, textAlign: 'center' },
  button: { marginTop: 12, minWidth: 120 },
});
