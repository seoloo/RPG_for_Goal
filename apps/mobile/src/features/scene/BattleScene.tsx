import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { characterStage, type CharacterState } from '@rpg/core';
import { FX, characterImage } from '@/features/art/images';
import { FloatingTexts, useFloatingTexts } from './FloatingTexts';
import { NATIVE, flash, lunge, shake, useBreathing } from './motion';
import type { SceneTarget } from './sceneTarget';

const ATTACK_EVERY_MS = 2400;
const ART_RATIO = 1920 / 1080; // portrait scene art (docs/ART_SPEC_IDLE.md)
const CROP_BOTTOM = 0.2; // hide the lowest 20% so shelves and floor both show

/** One-shot effect sprite: pops in, fades out. */
function useBurst() {
  const v = useRef(new Animated.Value(0)).current;
  const fire = useCallback(
    (durationMs = 420) => {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: durationMs, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
    },
    [v],
  );
  const opacity = v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.3] });
  return { fire, opacity, scale };
}

/**
 * The living home scene. Purely visual: every number shown comes from the
 * server (credited minutes, HP). Between heartbeats the attacks are only motion.
 */
export function BattleScene({
  character,
  background,
  target,
  fighting,
  creditedSeconds,
}: {
  character: CharacterState;
  background: ImageSourcePropType;
  target: SceneTarget | null;
  fighting: boolean;
  creditedSeconds: number;
}) {
  const bob = useBreathing(4, 2400);
  const targetBob = useBreathing(3, 3100);
  const heroX = useRef(new Animated.Value(0)).current;
  const targetX = useRef(new Animated.Value(0)).current;
  const targetIn = useRef(new Animated.Value(1)).current;
  const targetBlink = useRef(new Animated.Value(0)).current;
  const heroBlink = useRef(new Animated.Value(0)).current;
  const slash = useBurst();
  const spark = useBurst();
  const sparkle = useBurst();
  const floats = useFloatingTexts();
  const { push } = floats;
  const [width, setWidth] = useState(0);
  const fireSlash = slash.fire;
  const fireSpark = spark.fire;
  const fireSparkle = sparkle.fire;
  const targetKey = target?.key ?? null;

  // Auto-attack loop while a study session runs.
  useEffect(() => {
    if (!fighting || !targetKey) return;
    const timer = setInterval(() => {
      lunge(heroX, 28);
      setTimeout(() => {
        fireSlash(320);
        shake(targetX, 6);
        flash(targetBlink);
      }, 120);
    }, ATTACK_EVERY_MS);
    return () => clearInterval(timer);
  }, [fighting, targetKey, heroX, targetX, targetBlink, fireSlash]);

  // Each credited minute (from the server heartbeat) is a real hit.
  const lastMinutes = useRef<number | null>(null);
  const minutes = Math.floor(creditedSeconds / 60);
  useEffect(() => {
    const prev = lastMinutes.current;
    lastMinutes.current = minutes;
    if (prev === null || !fighting || minutes <= prev) return;
    fireSpark();
    push(`+${minutes - prev}분`, '#fde047', 62);
  }, [minutes, fighting, push, fireSpark]);

  // A new target mid-fight means the last one fell (a 30-minute block was completed).
  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    const prev = lastKey.current;
    lastKey.current = targetKey;
    if (!targetKey || prev === null || prev === targetKey) return;
    if (fighting) {
      fireSparkle(900);
      push('처치!', '#fcd34d', 58);
    }
    targetIn.setValue(0);
    Animated.timing(targetIn, { toValue: 1, duration: 600, easing: Easing.out(Easing.back(1.4)), useNativeDriver: NATIVE }).start();
  }, [targetKey, fighting, push, targetIn, fireSparkle]);

  // HP changes reported by the server: shake on damage, sparkle on heal.
  const lastHp = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastHp.current;
    lastHp.current = character.hp;
    if (prev === null || prev === character.hp) return;
    const delta = character.hp - prev;
    if (delta < 0) {
      shake(heroX, 10);
      flash(heroBlink, 300);
      push(`${delta}`, '#f87171', 14);
    } else {
      push(`+${delta}`, '#4ade80', 14);
    }
  }, [character.hp, heroX, heroBlink, push]);

  const status = fighting
    ? `전투 중 · ${minutes}분 인정${target ? ` · ${target.name}` : ''}`
    : target
      ? `${target.name}이(가) 기다리고 있습니다`
      : '쉬는 중';

  return (
    <View style={styles.scene} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* Portrait art scaled to the scene width; the floor band lines up with the characters' feet. */}
      {width > 0 ? (
        <Image
          source={background}
          style={[
            styles.background,
            { width, height: width * ART_RATIO, bottom: -width * ART_RATIO * CROP_BOTTOM },
          ]}
          resizeMode="cover"
        />
      ) : null}
      <View style={styles.topShade} />
      <Text style={styles.status} numberOfLines={1}>
        {status}
      </Text>

      <Animated.View style={[styles.hero, { transform: [{ translateX: heroX }, { translateY: bob }] }]}>
        <Animated.Image
          source={characterImage(characterStage(character.level))}
          style={[styles.fill, { opacity: heroBlink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] }) }]}
          resizeMode="contain"
          accessibilityLabel="내 캐릭터"
        />
      </Animated.View>

      {target ? (
        <Animated.View
          style={[
            styles.target,
            !fighting ? styles.targetIdle : null,
            {
              transform: [
                { translateX: Animated.add(targetX, targetIn.interpolate({ inputRange: [0, 1], outputRange: [140, 0] })) },
                { translateY: targetBob },
              ],
            },
          ]}
        >
          <Animated.Image
            source={target.image}
            style={[styles.fill, { opacity: targetBlink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) }]}
            resizeMode="contain"
            accessibilityLabel={target.name}
          />
          <Animated.Image
            source={FX.slash}
            pointerEvents="none"
            style={[styles.fx, { opacity: slash.opacity, transform: [{ scale: slash.scale }, { rotate: '-20deg' }] }]}
            resizeMode="contain"
          />
          <Animated.Image
            source={FX.hitSpark}
            pointerEvents="none"
            style={[styles.fxSmall, { tintColor: '#fde047', opacity: spark.opacity, transform: [{ scale: spark.scale }] }]}
            resizeMode="contain"
          />
        </Animated.View>
      ) : null}

      <Animated.Image
        source={FX.sparkle}
        pointerEvents="none"
        style={[styles.sparkle, { tintColor: '#fcd34d', opacity: sparkle.opacity, transform: [{ scale: sparkle.scale }] }]}
        resizeMode="contain"
      />
      <FloatingTexts items={floats.items} onDone={floats.remove} />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { height: 300, borderRadius: 16, overflow: 'hidden', backgroundColor: '#2b2140' },
  background: { position: 'absolute', left: 0 },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 44, backgroundColor: '#0007' },
  status: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    color: '#fff',
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowRadius: 3,
  },
  fill: { width: '100%', height: '100%' },
  hero: { position: 'absolute', left: '4%', bottom: 18, width: 150, height: 170 },
  target: { position: 'absolute', right: '3%', bottom: 16, width: 160, height: 180 },
  targetIdle: { opacity: 0.85 },
  fx: { position: 'absolute', left: '5%', top: '5%', width: '90%', height: '90%' },
  fxSmall: { position: 'absolute', left: '25%', top: '20%', width: '50%', height: '50%' },
  sparkle: { position: 'absolute', right: '8%', bottom: 60, width: 160, height: 160 },
});
