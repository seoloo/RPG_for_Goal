import { useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { characterStage, type CharacterState, type LevelProgress } from '@rpg/core';
import { FX, SCENE, characterImage } from '@/features/art/images';
import type { Companion as CompanionInfo } from '@/features/collection/companion';
import { AmbientLight, AmbientMotes, type SceneMood } from '@/features/scene/AmbientLayer';
import { Companion } from '@/features/scene/Companion';
import { Particles } from '@/features/scene/Particles';
import { useBreathing, usePulse, useSpin } from '@/features/scene/motion';
import { useHeroIdle } from '@/features/scene/useHeroIdle';
import { ArenaHud } from './ArenaHud';
import { BossFigure, FallingFoe } from './BossFigure';
import { DamageNumbers } from './DamageNumbers';
import type { RaidView } from './raidModel';
import { SkillBar } from './SkillBar';
import { useRaidDirector } from './useRaidDirector';

const ART_RATIO = 1920 / 1080; // portrait scene art (docs/ART_SPEC_IDLE.md)
const CROP_BOTTOM = 0.12;
const ALLY_SPOTS = [
  { left: '30%', top: '38%' },
  { left: '1%', top: '34%' },
  { left: '27%', top: '60%' },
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
  topInset,
}: {
  character: CharacterState;
  progress: LevelProgress;
  view: RaidView;
  fighting: boolean;
  companions: CompanionInfo[];
  topInset: number;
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
  const heroBob = useBreathing(fighting ? 3 : 4, fighting ? 1200 : 2400, running);
  const bossBob = useBreathing(fighting ? 5 : 7, fighting ? 1500 : 3000, running);
  const backBob = useBreathing(10, 5200, running && !!backdrop);
  const rage = usePulse(1400, running && !!front?.enraged);
  const spin = useSpin(9000, running);
  const idle = useHeroIdle(running && !fighting);

  const mood: SceneMood = !fighting ? 'calm' : front?.kind === 'raid' ? 'arena' : 'dungeon';
  const background = !fighting ? SCENE.library : front?.kind === 'raid' ? SCENE.bossArena : SCENE.dungeon;
  const heroImage = characterImage(characterStage(character.level));
  const heroRotate = d.hero.lean.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-8deg', '0deg', '10deg'] });
  const bossAlive = !!front && front.hp > 0;
  const bw = width + 24;

  const hint = !view.hasGoals
    ? '목표를 만들면 오늘의 보스가 나타납니다'
    : !front
      ? '오늘의 전투 완료 · 아침 9시 정산을 기다리는 중'
      : fighting
        ? null
        : '⚔ 공부를 시작하면 자동 전투가 시작됩니다';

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

        {backdrop ? (
          <Animated.Image
            source={backdrop.image}
            style={[styles.backdrop, { transform: [{ translateY: backBob }] }]}
            resizeMode="contain"
          />
        ) : null}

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
                { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
              ],
            },
          ]}
          resizeMode="contain"
        />

        {front ? (
          <>
            <View style={[styles.shadow, styles.bossShadow]} />
            <BossFigure
              foe={front}
              enter={d.boss.enter}
              x={d.boss.x}
              bob={bossBob}
              white={d.boss.white}
              rage={rage}
              slashes={d.fx.slash.map((b) => b.v)}
              spark={d.fx.spark.v}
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
            style={ALLY_SPOTS[i] ?? ALLY_SPOTS[0]}
          />
        ))}

        <View style={[styles.shadow, styles.heroShadow]} />
        <Animated.View
          style={[
            styles.hero,
            {
              transform: [
                { translateX: d.hero.x },
                { translateY: Animated.add(heroBob, idle.y) },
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

        {d.taunt ? (
          <View style={styles.taunt} pointerEvents="none">
            <Text style={styles.tauntText}>{d.taunt}</Text>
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

      <View style={[styles.hud, { top: topInset + 6 }]} pointerEvents="box-none">
        <ArenaHud character={character} progress={progress} front={front} backdrop={backdrop} />
      </View>

      <View style={styles.bottom} pointerEvents="none">
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        <SkillBar level={character.level} cooldowns={d.cooldowns} auto={fighting && bossAlive} running={running} />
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

const text = { textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } } as const;

const styles = StyleSheet.create({
  arena: { flex: 1, overflow: 'hidden', backgroundColor: '#140f22' },
  camera: { position: 'absolute', top: -12, bottom: -12, left: -12, right: -12 },
  background: { position: 'absolute', left: 0 },
  fill: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  red: { backgroundColor: '#ef4444' },
  gold: { backgroundColor: '#fde68a' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: '30%', backgroundColor: '#0b071866' },
  backdrop: { position: 'absolute', left: '26%', top: '18%', width: '84%', height: '54%', opacity: 0.55, tintColor: '#1a0f2e' },
  burst: { position: 'absolute', left: '28%', top: '22%', width: '72%', height: '52%', tintColor: '#fde68a' },
  bossShadow: { left: '46%', top: '61%', width: '38%' },
  hero: { position: 'absolute', left: '9%', top: '46%', width: '38%', height: '32%' },
  heroShadow: { left: '17%', top: '71%', width: '22%' },
  shadow: { position: 'absolute', height: 14, borderRadius: 50, backgroundColor: '#0006' },
  pillar: { position: 'absolute', left: '52%', top: 0, width: '26%', bottom: '24%', backgroundColor: '#fde68a' },
  taunt: {
    position: 'absolute',
    left: '40%',
    top: '30%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#fffffff0',
  },
  tauntText: { color: '#1f1a2e', fontWeight: '800', fontSize: 13 },
  banner: { position: 'absolute', left: 0, right: 0, top: '40%', alignItems: 'center' },
  bannerText: { color: '#fcd34d', fontSize: 30, fontWeight: '900', fontStyle: 'italic', ...text },
  hud: { position: 'absolute', left: 0, right: 0 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center', gap: 8 },
  hint: { color: '#fff', fontWeight: '800', fontSize: 13, ...text },
});
