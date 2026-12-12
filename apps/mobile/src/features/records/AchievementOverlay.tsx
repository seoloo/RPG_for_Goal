import { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Achievement } from '@rpg/api';
import { FX } from '@/features/art/images';
import { NATIVE } from '@/features/scene/motion';
import { GameButton } from '@/features/theme/GameButton';
import { C, F, G, frame, titled } from '@/features/theme/theme';
import { AchievementMedal } from './AchievementMedal';

/** "업적 달성!" for the badges just earned; one card even when several came at once. */
export function AchievementOverlay({ earned, onClose }: { earned: Achievement[]; onClose: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(pulse, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    });
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const first = earned[0];
  if (!first) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.panel} accessibilityViewIsModal>
          <View style={styles.hero}>
            <Animated.Image
              source={FX.lightBurst}
              resizeMode="contain"
              style={[
                styles.burst,
                {
                  opacity: pulse.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.9, 0.35] }),
                  transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.3] }) }],
                },
              ]}
            />
            <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.4, 1.12, 1] }) }] }}>
              <AchievementMedal metric={first.metric} earned size={72} />
            </Animated.View>
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            업적 달성{earned.length > 1 ? ` ×${earned.length}` : ''}
          </Text>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
            {earned.map((a) => (
              <View key={a.id} style={styles.item}>
                <AchievementMedal metric={a.metric} earned size={32} />
                <View style={styles.copy}>
                  <Text style={styles.name}>{a.name}</Text>
                  <Text style={styles.detail}>{a.description}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <Text style={styles.hint}>도감의 "업적"에서 모두 볼 수 있어요.</Text>
          <GameButton label="확인" tone="yellow" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: '#0f0b08dc' },
  panel: { ...frame, width: '100%', maxWidth: 380, maxHeight: '100%', padding: 16, gap: G.gap, alignItems: 'stretch' },
  hero: { height: 104, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', width: 140, height: 140, tintColor: C.accent },
  title: { ...titled(22), color: C.accent, textAlign: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  list: { gap: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 8, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  copy: { flex: 1, gap: 1 },
  name: { ...titled(15) },
  detail: { color: C.mute, fontFamily: F.body, fontSize: 12, lineHeight: 17 },
  hint: { color: C.mute, fontFamily: F.body, fontSize: 12, textAlign: 'center' },
});
