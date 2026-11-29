import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { characterStage, type CharacterState } from '@rpg/core';
import { characterImage } from '@/features/art/images';
import { FloatingTexts, useFloatingTexts } from './FloatingTexts';
import { flash, lunge, shake, useBreathing } from './motion';

const ATTACK_EVERY_MS = 2400;

export interface SceneTarget {
  image: ImageSourcePropType;
  name: string;
}

/**
 * The living home scene. Purely visual: every number shown comes from the
 * server (credited minutes, HP). Between heartbeats the attacks are only motion.
 */
export function BattleScene({
  character,
  target,
  fighting,
  creditedSeconds,
}: {
  character: CharacterState;
  target: SceneTarget | null;
  fighting: boolean;
  creditedSeconds: number;
}) {
  const bob = useBreathing(4, 2400);
  const targetBob = useBreathing(3, 3100);
  const heroX = useRef(new Animated.Value(0)).current;
  const targetX = useRef(new Animated.Value(0)).current;
  const targetFlash = useRef(new Animated.Value(0)).current;
  const heroFlash = useRef(new Animated.Value(0)).current;
  const floats = useFloatingTexts();
  const { push } = floats;

  // Auto-attack loop while a study session runs.
  useEffect(() => {
    if (!fighting || !target) return;
    const timer = setInterval(() => {
      lunge(heroX, 28);
      setTimeout(() => {
        shake(targetX, 6);
        flash(targetFlash);
      }, 120);
    }, ATTACK_EVERY_MS);
    return () => clearInterval(timer);
  }, [fighting, target, heroX, targetX, targetFlash]);

  // Each credited minute (from the server heartbeat) is a real hit.
  const lastMinutes = useRef<number | null>(null);
  const minutes = Math.floor(creditedSeconds / 60);
  useEffect(() => {
    const prev = lastMinutes.current;
    lastMinutes.current = minutes;
    if (prev === null || !fighting || minutes <= prev) return;
    push(`+${minutes - prev}분`, '#fde047', 62);
  }, [minutes, fighting, push]);

  // HP changes reported by the server: shake on damage, sparkle on heal.
  const lastHp = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastHp.current;
    lastHp.current = character.hp;
    if (prev === null || prev === character.hp) return;
    const delta = character.hp - prev;
    if (delta < 0) {
      shake(heroX, 10);
      flash(heroFlash, 300);
      push(`${delta}`, '#f87171', 14);
    } else {
      push(`+${delta}`, '#4ade80', 14);
    }
  }, [character.hp, heroX, heroFlash, push]);

  const status = fighting ? `전투 중 · ${minutes}분 인정` : target ? '보스가 기다리고 있습니다' : '쉬는 중';

  return (
    <View style={[styles.scene, fighting ? styles.sceneFight : styles.sceneRest]}>
      <View style={styles.floor} />
      <Text style={styles.status}>{status}</Text>

      <Animated.View style={[styles.hero, { transform: [{ translateX: heroX }, { translateY: bob }] }]}>
        <Animated.Image
          source={characterImage(characterStage(character.level))}
          style={[styles.heroImage, { opacity: heroFlash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] }) }]}
          resizeMode="contain"
          accessibilityLabel="내 캐릭터"
        />
      </Animated.View>

      {target ? (
        <Animated.View
          style={[
            styles.target,
            !fighting ? styles.targetIdle : null,
            { transform: [{ translateX: targetX }, { translateY: targetBob }] },
          ]}
        >
          <Animated.Image
            source={target.image}
            style={[styles.targetImage, { opacity: targetFlash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) }]}
            resizeMode="contain"
            accessibilityLabel={target.name}
          />
        </Animated.View>
      ) : null}

      <FloatingTexts items={floats.items} onDone={floats.remove} />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { height: 260, borderRadius: 16, overflow: 'hidden', justifyContent: 'flex-end' },
  sceneRest: { backgroundColor: '#2b2140' },
  sceneFight: { backgroundColor: '#3a1f24' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '32%', backgroundColor: '#0006' },
  status: {
    position: 'absolute',
    top: 12,
    left: 14,
    color: '#fff',
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowRadius: 3,
  },
  hero: { position: 'absolute', left: '6%', bottom: 24, width: 150, height: 170 },
  heroImage: { width: '100%', height: '100%' },
  target: { position: 'absolute', right: '4%', bottom: 20, width: 170, height: 190 },
  targetIdle: { opacity: 0.85 },
  targetImage: { width: '100%', height: '100%' },
});
