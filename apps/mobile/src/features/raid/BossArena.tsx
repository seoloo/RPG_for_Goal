import { useState } from 'react';
import { Animated, Image, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useIsFocused } from 'expo-router';
import { characterStage, type CharacterState, type LevelProgress } from '@rpg/core';
import { FX, SCENE, characterImage } from '@/features/art/images';
import type { Companion as CompanionInfo } from '@/features/collection/companion';
import { AmbientLight, AmbientMotes, type SceneMood } from '@/features/scene/AmbientLayer';
import { Companion } from '@/features/scene/Companion';
import { Particles } from '@/features/scene/Particles';
import { LoopView, bobLoop } from '@/features/scene/LoopView';
import { useHeroIdle } from '@/features/scene/useHeroIdle';
import { C, F, G, outlined } from '@/features/theme/theme';
import { ArenaHud } from './ArenaHud';
import { BossFigure, FallingFoe } from './BossFigure';
import { DamageNumbers } from './DamageNumbers';
import type { RaidView } from './raidModel';
import { useBossTaunts } from './useBossTaunts';
import { useRaidDirector } from './useRaidDirector';

/**
 * Soft shade on the web (a CSS gradient, so no hard edge over the art);
 * native has no gradients without a library, so it keeps a flat tint.
 */
function shade(gradient: string, flat: string): ViewStyle {
  return Platform.OS === 'web'
    ? ({ backgroundImage: gradient } as unknown as ViewStyle)
    : { backgroundColor: flat };
}

const ART_RATIO = 1920 / 1080; // portrait scene art (docs/ART_SPEC_IDLE.md)
const CROP_BOTTOM = 0.12;
/** Box the hero stands in. */
const HERO_BOX = { position: 'absolute', left: '17%', top: '55%', width: '34%', height: '30%' } as const;
const HERO_BOB_REST = bobLoop(4, 2400);
const HERO_BOB_FIGHT = bobLoop(3, 1200);
// A column at the left edge, behind the hero: clear of the hero, the boss and the nameplate.
const ALLY_SPOTS = [
  { left: '3%', top: '64%' },
  { left: '5%', top: '50%' },
  { left: '3%', top: '77%' },
] as const;

/**
 * Full-screen idle boss raid for the home tab. Purely visual: the boss HP is
 * today's promised study time (or the exam boss's planned hours) from the
 * server, drained live by useRaidClock; everything else is choreography.
 */
export function BossArena({
  character,
  progress,
  view,
  fighting,
  companions,
}: {
  character: CharacterState;
  progress: LevelProgress;
  view: RaidView;
  fighting: boolean;
  companions: CompanionInfo[];
}) {
  const running = useIsFocused();
  const [width, setWidth] = useState(0);
  const { front, backdrop } = view;
  const kills = useKills(front?.key ?? null, fighting);
  const d = useRaidDirector({
    front,
    fighting,
    power: view.power,
    level: character.level,
    hp: character.hp,
    allies: companions.length,
    running,
  });
  const idle = useHeroIdle(running && !fighting);

  const mood: SceneMood = !fighting ? 'calm' : front?.kind === 'raid' ? 'arena' : 'dungeon';
  // The foe's own stage, also while resting (it waits there); the study room once nothing is left today.
  const background = front?.scene ?? SCENE.library;
  const heroImage = characterImage(characterStage(character.level));
  const heroRotate = d.hero.lean.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-8deg', '0deg', '10deg'] });
  const bossAlive = !!front && front.hp > 0;
  const taunt = useBossTaunts({
    running,
    fighting,
    alive: bossAlive,
    hpRatio: front ? front.hp / front.hpMax : 0,
    context: {
      ...view.today,
      streak: character.streak,
      hp: character.hp,
      maxHp: character.maxHp,
      raidDaysLeft: view.raidDaysLeft,
      raidEnraged: view.raidEnraged,
      hour: new Date().getHours(),
    },
  });
  const bw = width + 24;

  // The study button lives in the panel below; the field only speaks when there is no foe.
  const hint = !view.hasGoals ? '목표를 만들면 오늘의 보스가 나타납니다' : !front ? '오늘의 전투 완료 · 정산을 기다리는 중' : null;

  return (
    <View style={styles.arena} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.camera, { transform: d.camera.getTranslateTransform() }]}>
        {width > 0 ? (
          <Image
            source={background}
            style={[styles.background, { width: bw, height: bw * ART_RATIO, bottom: -bw * ART_RATIO * CROP_BOTTOM }]}
            resizeMode="cover"
          />
        ) : null}
        <AmbientMotes mood={mood} running={running} />


        {/* light burst behind the boss (big skills, defeats) */}
        <Animated.Image
          source={FX.lightBurst}
          pointerEvents="none"
          style={[
            styles.burst,
            {
              opacity: d.fx.burst.v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
              transform: [
                { scale: d.fx.burst.v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] }) },
                { rotate: d.fx.burst.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
              ],
            },
          ]}
          resizeMode="contain"
        />

        {front ? (
          <>
            <BossFigure
              foe={front}
              enter={d.boss.enter}
              x={d.boss.x}
              white={d.boss.white}
              slashes={d.fx.slash.map((b) => b.v)}
              spark={d.fx.spark.v}
              fighting={fighting}
              running={running}
            />
          </>
        ) : null}
        {d.fallen ? <FallingFoe key={d.fallen.id} foe={d.fallen.foe} t={d.leave} /> : null}

        {/* pillar of light (합격의 빛) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pillar,
            {
              opacity: d.fx.pillar.v.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [0, 0.85, 0.6, 0] }),
              transform: [{ scaleX: d.fx.pillar.v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.1, 1, 0.3] }) }],
            },
          ]}
        />

        {companions.map((c, i) => (
          <Companion
            key={c.id}
            companion={c}
            fighting={fighting}
            kills={kills}
            running={running}
            index={i}
            style={ALLY_SPOTS[i] ?? ALLY_SPOTS[0]}
          />
        ))}

        <LoopView loop={fighting ? HERO_BOB_FIGHT : HERO_BOB_REST} running={running} style={HERO_BOX}>
          <Animated.View
            style={[
              styles.fill,
              {
                transform: [
                  { translateX: d.hero.x },
                  { translateY: idle.y },
                  { rotate: heroRotate },
                  { scaleX: idle.scaleX },
                  { scaleY: idle.scaleY },
                ],
              },
            ]}
          >
            <Image source={heroImage} style={styles.fill} resizeMode="contain" accessibilityLabel="내 캐릭터" />
            <Animated.Image
              source={heroImage}
              style={[styles.overlay, { tintColor: '#ef4444', opacity: Animated.multiply(d.hero.hurt, 0.7) }]}
              resizeMode="contain"
            />
          </Animated.View>
        </LoopView>

        {taunt ? (
          <View style={front?.kind === 'raid' ? styles.tauntLord : styles.taunt} pointerEvents="none">
            <View style={styles.bubble}>
              <Text style={styles.tauntText}>{taunt}</Text>
              <View style={[styles.tail, front?.kind === 'raid' ? styles.tailLord : styles.tailBoss]} />
            </View>
          </View>
        ) : null}

        <Particles bursts={d.particles.bursts} onDone={d.particles.remove} />
        <DamageNumbers items={d.numbers.items} onDone={d.numbers.remove} />
      </Animated.View>

      {/* Screen-space layers: they do not shake with the camera. */}
      <AmbientLight mood={mood} running={running} />
      <Animated.View pointerEvents="none" style={[styles.cover, styles.red, { opacity: Animated.multiply(d.redFlash, 0.35) }]} />
      <Animated.View pointerEvents="none" style={[styles.cover, styles.gold, { opacity: Animated.multiply(d.goldFlash, 0.45) }]} />
      <View pointerEvents="none" style={styles.topShade} />

      {d.banner ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.banner,
            {
              opacity: d.fx.banner.v.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ scale: d.fx.banner.v.interpolate({ inputRange: [0, 0.1, 0.2, 1], outputRange: [2, 0.9, 1, 1] }) }],
            },
          ]}
        >
          <Text style={styles.bannerText}>{d.banner}</Text>
        </Animated.View>
      ) : null}

      <View style={styles.fieldShade} pointerEvents="none" />
      <ArenaHud front={front} backdrop={backdrop} />

      <View style={styles.bottom} pointerEvents="box-none">
        {hint ? (
          <Text style={styles.hint} pointerEvents="none">
            {hint}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Counts foes beaten while this screen watched (companions cheer on each). */
function useKills(frontKey: string | null, fighting: boolean): number {
  const [state, setState] = useState({ key: frontKey, kills: 0 });
  if (state.key !== frontKey) setState({ key: frontKey, kills: fighting ? state.kills + 1 : state.kills });
  return state.kills;
}

const styles = StyleSheet.create({
  arena: { flex: 1, overflow: 'hidden', backgroundColor: C.bg },
  camera: { position: 'absolute', top: -12, bottom: -12, left: -12, right: -12 },
  background: { position: 'absolute', left: 0 },
  fill: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  red: { backgroundColor: '#ef4444' },
  gold: { backgroundColor: '#fde68a' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: '34%', ...shade('linear-gradient(#000a, #0000)', '#0a070466') },
  fieldShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '14%',
    ...shade(`linear-gradient(#0000, #000a 60%, ${C.bg})`, '#0a070466'),
  },
  burst: { position: 'absolute', left: '28%', top: '30%', width: '72%', height: '52%', tintColor: '#fde68a' },
  pillar: { position: 'absolute', left: '52%', top: 0, width: '26%', bottom: '16%', backgroundColor: '#fde68a' },
  // Above the boss's head, centred on it, pointing down at it.
  taunt: { position: 'absolute', left: '30%', right: '10%', top: '42%', alignItems: 'center' },
  // The lord stands taller: the bubble moves to the hero's side and points right at him.
  tauntLord: { position: 'absolute', left: '6%', right: '50%', top: '42%', alignItems: 'flex-end' },
  bubble: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#f3ead9f2',
    borderWidth: 1.5,
    borderColor: C.gold,
  },
  tail: {
    position: 'absolute',
    bottom: -6,
    width: 10,
    height: 10,
    backgroundColor: '#f3ead9',
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: C.gold,
    transform: [{ rotate: '45deg' }],
  },
  tailBoss: { left: '50%', marginLeft: -5 },
  tailLord: { right: 12 },
  tauntText: { color: C.stroke, fontFamily: F.body, fontWeight: '800', fontSize: 13, lineHeight: 18 },
  banner: { position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' },
  bannerText: { ...outlined(30, '900'), color: C.accent, fontFamily: F.title, textShadowRadius: 4 },
  bottom: { position: 'absolute', left: G.edge, right: G.edge, bottom: G.gap, gap: G.gap },
  hint: { ...outlined(12), textAlign: 'center' },
});
