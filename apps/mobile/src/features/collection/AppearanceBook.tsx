import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { characterStage, type CharacterStage } from '@rpg/core';
import { characterImage } from '@/features/art/images';
import {
  CHARACTER_STAGES,
  STAGE_NAME,
  chooseAppearance,
  stageUnlockLevel,
  useAppearance,
} from '@/features/character/appearance';
import { useCharacter } from '@/features/character/useCharacter';
import { TileGrid } from './TileGrid';

function LookTile({
  stage,
  width,
  level,
  worn,
}: {
  stage: CharacterStage;
  width: number;
  level: number;
  worn: boolean;
}) {
  const unlocked = stage <= characterStage(level);
  const from = stageUnlockLevel(stage);
  const box = { width: width - INSET, height: width - INSET };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: worn, disabled: !unlocked }}
      accessibilityLabel={unlocked ? `${STAGE_NAME[stage]} 외형 사용하기` : `${STAGE_NAME[stage]} 외형, Lv.${from}에 해금`}
      disabled={!unlocked || worn}
      onPress={() => chooseAppearance(stage, level)}
      style={[styles.card, { width }, worn ? styles.cardWorn : null]}
    >
      <Image
        source={characterImage(stage)}
        style={[box, unlocked ? null : styles.silhouette]}
        resizeMode="contain"
      />
      <Text style={styles.name} numberOfLines={1}>
        {unlocked ? STAGE_NAME[stage] : '???'}
      </Text>
      <Text style={[styles.state, worn ? styles.stateWorn : null]} numberOfLines={1}>
        {worn ? '사용 중' : unlocked ? `Lv.${from} · 사용하기` : `Lv.${from}에 해금`}
      </Text>
    </Pressable>
  );
}

/** Every look of the hero: the ones already earned can be worn again, the rest show as silhouettes. */
export function AppearanceBook() {
  const { character, error } = useCharacter();
  if (!character) return <Text>{error ?? '불러오는 중...'}</Text>;
  return <AppearanceGrid level={character.level} />;
}

export function AppearanceGrid({ level }: { level: number }) {
  const worn = useAppearance(level);
  const newest = characterStage(level);
  return (
    <View style={styles.root}>
      <Text style={styles.summary}>
        {newest} / {CHARACTER_STAGES.length} 해금 · 레벨이 오르면 새 외형이 열려요
      </Text>
      <Text style={styles.note}>
        열린 외형은 눌러서 다시 입을 수 있어요. 홈과 전투에 바로 보이며, 이 기기에만 저장돼요.
      </Text>
      <TileGrid
        items={CHARACTER_STAGES}
        render={(s, w) => <LookTile key={s} stage={s} width={w} level={level} worn={s === worn} />}
      />
      {worn !== newest ? (
        <Pressable accessibilityRole="button" onPress={() => chooseAppearance(null, level)} style={styles.reset}>
          <Text style={styles.resetText}>최신 외형으로 돌아가기 ({STAGE_NAME[newest]})</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** card padding + border on both sides */
const INSET = 2 * (6 + 2);

const styles = StyleSheet.create({
  root: { gap: 10 },
  summary: { fontWeight: '600' },
  note: { opacity: 0.7, fontSize: 13 },
  card: { borderWidth: 2, borderColor: '#8884', borderRadius: 12, padding: 6, alignItems: 'center', gap: 2 },
  cardWorn: { borderColor: '#a8875a', backgroundColor: '#a8875a22' },
  silhouette: { tintColor: '#000', opacity: 0.35 },
  name: { fontSize: 13, fontWeight: '700' },
  state: { fontSize: 11, opacity: 0.7 },
  stateWorn: { opacity: 1, fontWeight: '700', color: '#a8875a' },
  reset: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#a8875a',
  },
  resetText: { fontWeight: '700', color: '#a8875a' },
});
