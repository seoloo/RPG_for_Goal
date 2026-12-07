import { Image, StyleSheet, Text, View } from 'react-native';
import { type CharacterState, type LevelProgress } from '@rpg/core';
import { characterImage } from '@/features/art/images';
import { useAppearance } from './appearance';
import { StatBar } from './StatBar';

export function CharacterCard({
  character,
  progress,
  size = 'small',
  showImage = true,
}: {
  character: CharacterState;
  progress: LevelProgress;
  size?: 'small' | 'large';
  /** false when the character is already drawn elsewhere (home battle scene) */
  showImage?: boolean;
}) {
  const large = size === 'large';
  const look = useAppearance(character.level);
  return (
    <View style={[styles.card, large ? styles.cardLarge : null]}>
      {showImage ? (
        <Image
          source={characterImage(look)}
          style={large ? styles.imageLarge : styles.image}
          resizeMode="contain"
          accessibilityLabel="내 캐릭터"
        />
      ) : null}
      <View style={styles.stats}>
        <Text style={styles.level}>Lv.{character.level}</Text>
        <StatBar label="HP" value={character.hp} max={character.maxHp} color="#e5484d" />
        <StatBar label="XP" value={progress.xpIntoLevel} max={progress.xpForLevel} color="#3b82f6" />
        <Text style={styles.meta}>
          연속 {character.streak}일 · 사망 {character.deaths}회
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#8884',
  },
  cardLarge: { flexDirection: 'column', alignItems: 'stretch' },
  image: { width: 96, height: 96 },
  imageLarge: { width: '100%', height: 280 },
  stats: { flex: 1, gap: 6 },
  level: { fontSize: 24, fontWeight: '800' },
  meta: { opacity: 0.8 },
});
