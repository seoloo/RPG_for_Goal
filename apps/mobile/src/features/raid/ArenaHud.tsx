import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { CharacterState, LevelProgress } from '@rpg/core';
import { formatDamage, type Foe } from './raidModel';

/** Bar whose fill follows `ratio`; a pale trail lags behind like action-game HP bars. */
function TrailBar({ ratio, color, height, trail = true }: { ratio: number; color: string; height: number; trail?: boolean }) {
  const r = Math.max(0, Math.min(1, ratio));
  const fill = useRef(new Animated.Value(r)).current;
  const lag = useRef(new Animated.Value(r)).current;
  const shown = useRef(r);
  useEffect(() => {
    const up = r > shown.current;
    shown.current = r;
    if (up) {
      lag.setValue(r);
      Animated.timing(fill, { toValue: r, duration: 400, useNativeDriver: false }).start();
      return;
    }
    Animated.timing(fill, { toValue: r, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    Animated.sequence([
      Animated.delay(300),
      Animated.timing(lag, { toValue: r, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]).start();
  }, [r, fill, lag]);
  const pct = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      {trail ? <Animated.View style={[styles.lag, { width: pct(lag) }]} /> : null}
      <Animated.View style={[styles.fillBar, { width: pct(fill), backgroundColor: color }]} />
      <View style={[styles.shine, { height: Math.max(2, height / 3) }]} />
    </View>
  );
}

function PlayerPanel({ character, progress }: { character: CharacterState; progress: LevelProgress }) {
  return (
    <Link href="/character" asChild>
      <Pressable style={styles.player} accessibilityRole="link" accessibilityLabel="캐릭터 보기">
        <View style={styles.levelBadge}>
          <Text style={styles.levelText}>Lv.{character.level}</Text>
        </View>
        <View style={styles.playerBars}>
          <View style={styles.barLine}>
            <Text style={styles.barTag}>HP</Text>
            <View style={styles.flex}>
              <TrailBar ratio={character.hp / Math.max(1, character.maxHp)} color="#ef4444" height={9} />
            </View>
            <Text style={styles.barNum}>
              {character.hp}/{character.maxHp}
            </Text>
          </View>
          <View style={styles.barLine}>
            <Text style={styles.barTag}>XP</Text>
            <View style={styles.flex}>
              <TrailBar ratio={progress.xpIntoLevel / Math.max(1, progress.xpForLevel)} color="#60a5fa" height={6} trail={false} />
            </View>
            <Text style={styles.barNum}>{Math.floor((progress.xpIntoLevel / Math.max(1, progress.xpForLevel)) * 100)}%</Text>
          </View>
        </View>
        <Text style={styles.streak}>🔥{character.streak}</Text>
      </Pressable>
    </Link>
  );
}

/** Top overlay: the player's bars, then the boss nameplate with its big HP bar. */
export function ArenaHud({
  character,
  progress,
  front,
  backdrop,
}: {
  character: CharacterState;
  progress: LevelProgress;
  front: Foe | null;
  backdrop: Foe | null;
}) {
  return (
    <View style={styles.root} pointerEvents="box-none">
      <PlayerPanel character={character} progress={progress} />
      {front ? (
        <View style={styles.bossPlate} pointerEvents="none">
          <Text style={[styles.bossName, front.enraged ? styles.rage : null]} numberOfLines={1}>
            {front.enraged ? '⚠ ' : ''}
            {front.name}
          </Text>
          <TrailBar
            ratio={front.hp / front.hpMax}
            color={front.kind === 'raid' ? '#a855f7' : front.kind === 'overtime' ? '#f97316' : '#e11d48'}
            height={16}
          />
          <View style={styles.bossLine}>
            <Text style={styles.caption} numberOfLines={1}>
              {front.caption}
            </Text>
            <Text style={styles.hpNum}>
              {formatDamage(front.hp)} / {formatDamage(front.hpMax)}
            </Text>
          </View>
          {backdrop ? (
            <View style={styles.raidLine}>
              <Text style={styles.raidName} numberOfLines={1}>
                {backdrop.caption}
              </Text>
              <View style={styles.flex}>
                <TrailBar ratio={backdrop.hp / backdrop.hpMax} color="#a855f7" height={5} trail={false} />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const shadow = { textShadowColor: '#000', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } } as const;

const styles = StyleSheet.create({
  root: { gap: 8, paddingHorizontal: 10 },
  flex: { flex: 1 },
  track: { width: '100%', backgroundColor: '#000a', borderWidth: 1, borderColor: '#0009', overflow: 'hidden' },
  lag: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#fde68a' },
  fillBar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  shine: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#ffffff38' },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 6,
    borderRadius: 12,
    backgroundColor: '#120d22b3',
    borderWidth: 1,
    borderColor: '#ffffff1f',
  },
  levelBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2b2140',
    borderWidth: 2,
    borderColor: '#fcd34d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: { color: '#fcd34d', fontWeight: '900', fontSize: 13 },
  playerBars: { flex: 1, gap: 4 },
  barLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barTag: { color: '#fff', fontSize: 10, fontWeight: '900', width: 16 },
  barNum: { color: '#fff', fontSize: 10, fontWeight: '700', minWidth: 52, textAlign: 'right', fontVariant: ['tabular-nums'] },
  streak: { color: '#fdba74', fontWeight: '900', fontSize: 14, ...shadow },
  bossPlate: { gap: 3, paddingHorizontal: 4 },
  bossName: { color: '#fff', fontWeight: '900', fontSize: 16, textAlign: 'center', ...shadow },
  rage: { color: '#fca5a5' },
  bossLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  caption: { flex: 1, color: '#e5e7eb', fontSize: 11, fontWeight: '700', ...shadow },
  hpNum: { color: '#fff', fontSize: 11, fontWeight: '900', fontVariant: ['tabular-nums'], ...shadow },
  raidLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  raidName: { color: '#d8b4fe', fontSize: 10, fontWeight: '800', maxWidth: '60%', ...shadow },
});
