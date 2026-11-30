import { useState } from 'react';
import { Animated, Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { characterStage, type CharacterState } from '@rpg/core';
import { FX, characterImage } from '@/features/art/images';
import { FloatingTexts } from './FloatingTexts';
import { Particles } from './Particles';
import { TargetHpBar } from './TargetHpBar';
import { usePulse, useBreathing } from './motion';
import type { SceneTarget } from './sceneTarget';
import { useBattleDirector, type Leaving } from './useBattleDirector';

const ART_RATIO = 1920 / 1080; // portrait scene art (docs/ART_SPEC_IDLE.md)
const CROP_BOTTOM = 0.2; // hide the lowest 20% so shelves and floor both show

/** Soft ellipse under a figure; shrinks as the figure rises. */
function GroundShadow({ lift, style }: { lift: Animated.Value; style: object }) {
  const scale = Animated.add(1, Animated.multiply(lift, 0.02));
  return <Animated.View pointerEvents="none" style={[styles.shadow, style, { transform: [{ scaleX: scale }] }]} />;
}

/** The defeated enemy spins up and away. */
function FallingTarget({ leaving, t }: { leaving: Leaving; t: Animated.Value }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.target,
        {
          opacity: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0.8, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, 110] }) },
            { translateY: t.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -90, -40] }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '420deg'] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) },
          ],
        },
      ]}
    >
      <Image source={leaving.target.image} style={styles.fill} resizeMode="contain" />
      <Animated.Image
        source={leaving.target.image}
        style={[styles.overlay, { tintColor: '#fff', opacity: t.interpolate({ inputRange: [0, 0.3], outputRange: [0.9, 0], extrapolate: 'clamp' }) }]}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

/**
 * The living home scene. Purely visual: every number shown comes from the
 * server (credited minutes, HP); the choreography lives in useBattleDirector.
 */
export function BattleScene({
  character,
  background,
  target,
  fighting,
  creditedSeconds,
  kills,
}: {
  character: CharacterState;
  background: ImageSourcePropType;
  target: SceneTarget | null;
  fighting: boolean;
  creditedSeconds: number;
  kills: number;
}) {
  const bob = useBreathing(4, 2400);
  const targetBob = useBreathing(3, 3100);
  const rage = usePulse(1600, !!target?.enraged);
  const d = useBattleDirector({ target, fighting, creditedSeconds, hp: character.hp });
  const [width, setWidth] = useState(0);

  const status = fighting
    ? `전투 중 · ${d.minutes}분 인정 · 처치 ${kills}`
    : target
      ? `${target.name}이(가) 기다리고 있습니다`
      : '쉬는 중';

  const heroRotate = d.hero.lean.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-7deg', '0deg', '9deg'] });
  const enterX = d.target.enter.interpolate({ inputRange: [0, 1], outputRange: [160, 0] });

  return (
    <View style={styles.scene} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.camera, { transform: d.camera.getTranslateTransform() }]}>
        {/* Portrait art scaled to the scene width; the floor band lines up with the characters' feet. */}
        {width > 0 ? (
          <Image
            source={background}
            style={[
              styles.background,
              { width: width + 24, height: (width + 24) * ART_RATIO, bottom: -(width + 24) * ART_RATIO * CROP_BOTTOM },
            ]}
            resizeMode="cover"
          />
        ) : null}

        <GroundShadow lift={bob} style={styles.heroShadow} />
        <Animated.View
          style={[styles.hero, { transform: [{ translateX: d.hero.x }, { translateY: bob }, { rotate: heroRotate }] }]}
        >
          <Image
            source={characterImage(characterStage(character.level))}
            style={styles.fill}
            resizeMode="contain"
            accessibilityLabel="내 캐릭터"
          />
          <Animated.Image
            source={characterImage(characterStage(character.level))}
            style={[styles.overlay, { tintColor: '#ef4444', opacity: Animated.multiply(d.hero.hurt, 0.7) }]}
            resizeMode="contain"
          />
        </Animated.View>

        {target ? (
          <>
            <GroundShadow lift={targetBob} style={styles.targetShadow} />
            <Animated.View
              style={[
                styles.target,
                {
                  opacity: fighting ? d.target.enter : Animated.multiply(d.target.enter, 0.85),
                  transform: [{ translateX: Animated.add(d.target.x, enterX) }, { translateY: targetBob }],
                },
              ]}
            >
              <View style={styles.hpBar}>
                <TargetHpBar
                  key={target.key}
                  hp={target.hp}
                  color={target.kind === 'boss' ? '#a855f7' : '#ef4444'}
                  raging={target.enraged}
                />
              </View>
              <Image source={target.image} style={styles.fill} resizeMode="contain" accessibilityLabel={target.name} />
              <Animated.Image
                source={target.image}
                pointerEvents="none"
                style={[styles.overlay, { tintColor: '#fff', opacity: Animated.multiply(d.target.white, 0.75) }]}
                resizeMode="contain"
              />
              <Animated.Image
                source={FX.slash}
                pointerEvents="none"
                style={[styles.fx, { opacity: d.slash.opacity, transform: [{ scale: d.slash.scale }, { rotate: '-20deg' }] }]}
                resizeMode="contain"
              />
              <Animated.Image
                source={FX.hitSpark}
                pointerEvents="none"
                style={[styles.fxSmall, { tintColor: '#fde047', opacity: d.spark.opacity, transform: [{ scale: d.spark.scale }] }]}
                resizeMode="contain"
              />
            </Animated.View>
          </>
        ) : null}
        {d.leaving ? <FallingTarget key={d.leaving.id} leaving={d.leaving} t={d.leave} /> : null}

        <Animated.Image
          source={FX.sparkle}
          pointerEvents="none"
          style={[styles.sparkle, { tintColor: '#fcd34d', opacity: d.sparkle.opacity, transform: [{ scale: d.sparkle.scale }] }]}
          resizeMode="contain"
        />
        <Particles bursts={d.particles.bursts} onDone={d.particles.remove} />
        <FloatingTexts items={d.floats.items} onDone={d.floats.remove} />
      </Animated.View>

      {/* Screen-space layers: they must not shake with the camera. */}
      {target?.enraged ? (
        <Animated.View pointerEvents="none" style={[styles.tint, styles.rage, { opacity: Animated.multiply(rage, 0.22) }]} />
      ) : null}
      <Animated.View pointerEvents="none" style={[styles.tint, styles.hurt, { opacity: Animated.multiply(d.redFlash, 0.35) }]} />
      <View style={styles.topShade} />
      <Text style={styles.status} numberOfLines={1}>
        {status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { height: 300, borderRadius: 16, overflow: 'hidden', backgroundColor: '#2b2140' },
  camera: { position: 'absolute', top: -12, bottom: -12, left: -12, right: -12 },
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
  overlay: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  hero: { position: 'absolute', left: '7%', bottom: 30, width: 150, height: 170 },
  heroShadow: { left: '7%', marginLeft: 35, bottom: 36, width: 80 },
  target: { position: 'absolute', right: '6%', bottom: 28, width: 160, height: 180 },
  targetShadow: { right: '6%', marginRight: 35, bottom: 38, width: 90 },
  shadow: { position: 'absolute', height: 12, borderRadius: 40, backgroundColor: '#0005' },
  hpBar: { position: 'absolute', top: -6, left: 0, right: 0, zIndex: 2 },
  fx: { position: 'absolute', left: '5%', top: '5%', width: '90%', height: '90%' },
  fxSmall: { position: 'absolute', left: '25%', top: '20%', width: '50%', height: '50%' },
  sparkle: { position: 'absolute', right: '10%', bottom: 72, width: 160, height: 160 },
  tint: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  rage: { backgroundColor: '#dc2626' },
  hurt: { backgroundColor: '#ef4444' },
});
