import { Image, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Link } from 'expo-router';
import type { CharacterState, LevelProgress } from '@rpg/core';
import { looksOf, newestLook, nextLookLevel, useLook } from '@/features/character/looks';
import { heroName } from '@/features/heroes/heroInfo';
import { TrailBar } from '@/features/raid/TrailBar';
import { C, F, G, outlined } from '@/features/theme/theme';

/** Height of the bar itself, below the top gap. */
export const HUD_HEIGHT = 64;
/**
 * Empty strip between the status bar and the bar: iOS home-screen apps blur
 * and dim the content right under the status bar, so nothing sits there.
 */
const TOP_AIR = 18;

/**
 * Top padding and full height of the bar. On the iPhone home-screen app the JS
 * safe-area inset can read 0 at launch (the bar then hides under the status
 * bar), so the web takes the inset from CSS env() like the tab bar does.
 * Native uses the inset it is given.
 */
export function hudFrame(safeTop: number): ViewStyle {
  if (Platform.OS === 'web') {
    const gap = `calc(env(safe-area-inset-top) + ${TOP_AIR}px)`;
    // CSS strings pass straight through react-native-web; RN's types only know numbers.
    return { paddingTop: gap, height: `calc(${HUD_HEIGHT}px + ${gap})` } as unknown as ViewStyle;
  }
  return { paddingTop: safeTop + TOP_AIR, height: HUD_HEIGHT + safeTop + TOP_AIR };
}

/** Top bar of the home screen: portrait with level, HP / XP bars, streak and today's study time. */
export function HomeHud({
  character,
  progress,
  studiedToday,
  safeTop,
}: {
  character: CharacterState;
  progress: LevelProgress;
  /** minutes credited today, all goals */
  studiedToday: number | null;
  /** safe-area inset at the top (native; the web reads CSS env()) */
  safeTop: number;
}) {
  const look = useLook(character.heroId, character.level);
  // the hero's name; before the first pick, the title of the level's look
  const title = heroName(character.heroId) ?? newestLook(looksOf(null), character.level).name;
  const xpRatio = progress.xpIntoLevel / Math.max(1, progress.xpForLevel);
  const next = nextLookLevel(character.heroId, character.level);
  const hours = studiedToday === null ? '-' : `${Math.floor((studiedToday / 60) * 10) / 10}h`;
  return (
    <Link href="/character" asChild>
      <Pressable
        style={StyleSheet.flatten([styles.root, hudFrame(safeTop)])}
        accessibilityRole="link"
        accessibilityLabel="캐릭터 보기"
      >
        <View style={styles.avatar}>
          <Image source={look.image} style={styles.portrait} resizeMode="contain" />
          <Text style={styles.level}>Lv.{character.level}</Text>
        </View>
        <View style={styles.who}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.chip} numberOfLines={1}>
              {next ? `Lv.${next}에 새 모습` : '최종 모습'}
            </Text>
          </View>
          <TrailBar
            ratio={character.hp / Math.max(1, character.maxHp)}
            color={C.hp}
            height={13}
            label={`HP ${character.hp} / ${character.maxHp}`}
          />
          <TrailBar ratio={xpRatio} color={C.xp} height={13} trail={false} label={`XP ${Math.floor(xpRatio * 100)}%`} />
        </View>
        <View style={styles.pills}>
          <View style={styles.pill} accessibilityLabel={`연속 ${character.streak}일`}>
            <Text style={styles.pillIcon}>🔥</Text>
            <Text style={styles.pillValue}>{character.streak}일</Text>
          </View>
          <View style={styles.pill} accessibilityLabel="오늘 공부 시간">
            <Text style={styles.pillIcon}>⏱</Text>
            <Text style={styles.pillValue}>{hours}</Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: G.gap,
    paddingHorizontal: G.edge,
    backgroundColor: C.head,
    borderBottomWidth: 2,
    borderBottomColor: C.gold,
  },
  avatar: {
    width: G.cell,
    height: G.cell,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: C.gold2,
    backgroundColor: C.plate1,
    overflow: 'hidden',
  },
  portrait: { position: 'absolute', left: -6, top: -2, width: 56, height: 56 },
  level: {
    ...outlined(10),
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    lineHeight: 14,
    textAlign: 'center',
    backgroundColor: '#0009',
  },
  who: { flex: 1, minWidth: 0, gap: 4 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { ...outlined(12), lineHeight: 14, fontFamily: F.title },
  chip: {
    ...outlined(9, '700'),
    lineHeight: 13,
    paddingHorizontal: 5,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: C.purpleDark,
    borderWidth: 1,
    borderColor: C.stroke,
  },
  pills: { width: 84, gap: 4 },
  pill: {
    height: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: C.well,
    borderWidth: 1.5,
    borderColor: C.gold3,
  },
  pillIcon: { fontSize: 11 },
  pillValue: { ...outlined(12), fontVariant: ['tabular-nums'] },
});
