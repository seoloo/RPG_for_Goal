import { useEffect, useRef } from 'react';
import { Animated, Button, Easing, Modal, StyleSheet, Text, View } from 'react-native';
import { BALANCE } from '@rpg/core';
import { FX } from '@/features/art/images';
import { deadImageOf, looksOf, newestLook } from './looks';
import { Particles, useParticles } from '@/features/scene/Particles';
import { NATIVE, shake, useSpin } from '@/features/scene/motion';
import type { ShownMilestone } from './useMilestones';

/** Full-screen level-up / death scene. Purely visual; the server already applied the change. */
export function MilestoneOverlay({ shown, onClose }: { shown: ShownMilestone | null; onClose: () => void }) {
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const flashV = useRef(new Animated.Value(0)).current;
  const titlePop = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const jolt = useRef(new Animated.Value(0)).current;
  const spin = useSpin(7000, !!shown && shown.milestone.kind !== 'death');
  const particles = useParticles();
  const fire = particles.fire;
  const death = shown?.milestone.kind === 'death';

  useEffect(() => {
    if (!shown) return;
    scale.setValue(0.6);
    opacity.setValue(0);
    titlePop.setValue(0);
    fall.setValue(0);
    flashV.setValue(1);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: NATIVE }),
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: NATIVE }),
      Animated.timing(flashV, { toValue: 0, duration: death ? 900 : 500, useNativeDriver: NATIVE }),
      Animated.sequence([
        Animated.delay(250),
        Animated.spring(titlePop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: NATIVE }),
      ]),
    ]).start();
    if (death) {
      shake(jolt, 12);
      Animated.timing(fall, { toValue: 1, duration: 900, easing: Easing.bounce, useNativeDriver: NATIVE }).start();
      return;
    }
    const bursts = [0, 350, 700].map((ms, i) =>
      setTimeout(
        () =>
          fire({ x: 50, y: 32, color: ['#fde68a', '#fcd34d', '#fff7d6'][i] ?? '#fde68a', image: FX.sparkle, count: 14, spread: 170, size: 26, durationMs: 1300, fall: 40 }),
        ms,
      ),
    );
    return () => bursts.forEach(clearTimeout);
  }, [shown, death, scale, opacity, flashV, titlePop, fall, jolt, fire]);

  if (!shown) return null;
  const m = shown.milestone;

  const looks = looksOf(shown.heroId);
  const image = m.kind === 'death' ? deadImageOf(shown.heroId) : newestLook(looks, m.to).image;
  const title = shown.reset ? '리셋' : death ? '쓰러졌습니다' : '레벨 업!';
  const lines: string[] =
    m.kind === 'death' && shown.reset
      ? [
          shown.xpLost !== null ? `XP ${shown.xpLost.toLocaleString()} 잃음` : '모은 XP를 모두 잃었습니다',
          '레벨 1부터 다시 시작 · 연속일 초기화',
          '수집품 삭제 · 보스 체력 회복 · 오늘 공부 시간 0',
          '목표만 그대로 남아 있습니다.',
        ]
      : m.kind === 'death'
      ? [
          shown.xpLost !== null ? `XP ${shown.xpLost.toLocaleString()} 잃음` : '모은 XP의 일부를 잃었습니다',
          '연속일 초기화 · HP 절반으로 부활',
          '수집품은 그대로 남아 있습니다.',
        ]
      : [
          `Lv.${m.from} → Lv.${m.to}`,
          `최대 HP +${BALANCE.maxHpPerLevel * (m.to - m.from)}`,
          ...(newestLook(looks, m.to).level > newestLook(looks, m.from).level ? ['새 모습이 열렸습니다!'] : []),
        ];

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, death ? styles.backdropDeath : styles.backdropLevel, { transform: [{ translateX: jolt }] }]}>
        <Animated.View style={[styles.panel, { opacity, transform: [{ scale }] }]}>
          <View style={styles.stage}>
            {!death ? (
              <Animated.Image
                source={FX.lightBurst}
                style={[styles.burst, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}
                resizeMode="contain"
              />
            ) : null}
            <Animated.Image
              source={image}
              style={[
                styles.image,
                death
                  ? { transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] }
                  : null,
              ]}
              resizeMode="contain"
              accessibilityLabel={title}
            />
          </View>
          <Animated.Text
            style={[
              styles.title,
              death ? styles.titleDeath : styles.titleLevel,
              { transform: [{ scale: titlePop.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }], opacity: titlePop },
            ]}
          >
            {title}
          </Animated.Text>
          {lines.map((l) => (
            <Text key={l} style={styles.line}>
              {l}
            </Text>
          ))}
          <View style={styles.button}>
            <Button title="확인" onPress={onClose} />
          </View>
        </Animated.View>
        <Particles bursts={particles.bursts} onDone={particles.remove} />
        <Animated.View
          pointerEvents="none"
          style={[styles.flash, { backgroundColor: death ? '#7f1d1d' : '#fffbe6', opacity: flashV }]}
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  backdropLevel: { backgroundColor: 'rgba(20, 30, 60, 0.88)' },
  backdropDeath: { backgroundColor: 'rgba(40, 0, 0, 0.9)' },
  panel: { width: '100%', maxWidth: 360, alignItems: 'center', gap: 6 },
  stage: { width: 280, height: 260, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', width: 340, height: 340, tintColor: '#fde68a', opacity: 0.8 },
  image: { width: 240, height: 240 },
  title: { fontSize: 36, fontWeight: '900', fontStyle: 'italic' },
  titleLevel: { color: '#fcd34d' },
  titleDeath: { color: '#fca5a5' },
  line: { color: '#fff', fontSize: 16, textAlign: 'center' },
  button: { marginTop: 12, minWidth: 120 },
  flash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
