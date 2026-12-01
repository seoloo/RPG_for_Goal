import type { ImageSourcePropType } from 'react-native';
import type { CharacterStage, Rarity } from '@rpg/core';

// Static requires so Metro bundles every image. Art is made by Codex per docs/ART_SPEC.md.
const COLLECTIBLES: Readonly<Record<string, ImageSourcePropType>> = {
  slime_ink: require<ImageSourcePropType>('../../../assets/art/collectibles/slime_ink.png'),
  owl_scribe: require<ImageSourcePropType>('../../../assets/art/collectibles/owl_scribe.png'),
  eraser_mimic: require<ImageSourcePropType>('../../../assets/art/collectibles/eraser_mimic.png'),
  coffee_sprite: require<ImageSourcePropType>('../../../assets/art/collectibles/coffee_sprite.png'),
  golem_desk: require<ImageSourcePropType>('../../../assets/art/collectibles/golem_desk.png'),
  fox_focus: require<ImageSourcePropType>('../../../assets/art/collectibles/fox_focus.png'),
  lamp_wisp: require<ImageSourcePropType>('../../../assets/art/collectibles/lamp_wisp.png'),
  bookworm_knight: require<ImageSourcePropType>('../../../assets/art/collectibles/bookworm_knight.png'),
  dragon_deadline: require<ImageSourcePropType>('../../../assets/art/collectibles/dragon_deadline.png'),
  clock_titan: require<ImageSourcePropType>('../../../assets/art/collectibles/clock_titan.png'),
  phoenix_retry: require<ImageSourcePropType>('../../../assets/art/collectibles/phoenix_retry.png'),
  crown_pass: require<ImageSourcePropType>('../../../assets/art/collectibles/crown_pass.png'),
};

const CHARACTER: Readonly<Record<CharacterStage, ImageSourcePropType>> = {
  1: require<ImageSourcePropType>('../../../assets/art/character/stage-1.png'),
  2: require<ImageSourcePropType>('../../../assets/art/character/stage-2.png'),
  3: require<ImageSourcePropType>('../../../assets/art/character/stage-3.png'),
  4: require<ImageSourcePropType>('../../../assets/art/character/stage-4.png'),
};

export const DEAD_CHARACTER = require<ImageSourcePropType>('../../../assets/art/character/dead.png');
export const BOSS = require<ImageSourcePropType>('../../../assets/art/boss/boss.png');
export const BOSS_ENRAGED = require<ImageSourcePropType>('../../../assets/art/boss/boss-enraged.png');

// Idle-scene art (docs/ART_SPEC_IDLE.md)
export const SCENE = {
  library: require<ImageSourcePropType>('../../../assets/art/scene/library.jpg'),
  dungeon: require<ImageSourcePropType>('../../../assets/art/scene/dungeon.jpg'),
  bossArena: require<ImageSourcePropType>('../../../assets/art/scene/boss-arena.jpg'),
  dawn: require<ImageSourcePropType>('../../../assets/art/scene/dawn.jpg'),
} as const;

export interface Monster {
  image: ImageSourcePropType;
  name: string;
}

/** Regular monsters: one per 30-minute study block. Order is the encounter order. */
export const MONSTERS: readonly Monster[] = [
  { image: require<ImageSourcePropType>('../../../assets/art/monsters/drowsy_slime.png'), name: '졸음 슬라임' },
  { image: require<ImageSourcePropType>('../../../assets/art/monsters/phone_imp.png'), name: '스마트폰 임프' },
  { image: require<ImageSourcePropType>('../../../assets/art/monsters/stray_thought_bat.png'), name: '잡념 박쥐' },
  { image: require<ImageSourcePropType>('../../../assets/art/monsters/notification_ghost.png'), name: '알림 유령' },
  {
    image: require<ImageSourcePropType>('../../../assets/art/monsters/procrastination_turtle.png'),
    name: '미루기 거북',
  },
  { image: require<ImageSourcePropType>('../../../assets/art/monsters/couch_golem.png'), name: '소파 골렘' },
];

function monsterImage(i: number): ImageSourcePropType {
  return (MONSTERS[i] ?? MONSTERS[0] ?? { image: BOSS }).image;
}

/**
 * "Today's boss", one per weekday (index 0 = Sunday). Until Codex draws the
 * dedicated art (docs/ART_SPEC_RAID.md) each one wears a regular monster's image.
 */
export const DAILY_BOSSES: readonly Monster[] = [
  { image: monsterImage(0), name: '졸음 슬라임 킹' },
  { image: monsterImage(5), name: '월요병 골렘' },
  { image: monsterImage(4), name: '미루기 대왕거북' },
  { image: monsterImage(2), name: '잡념 박쥐 군주' },
  { image: monsterImage(3), name: '알림 유령 여왕' },
  { image: monsterImage(1), name: '불금 임프 대장' },
  { image: monsterImage(5), name: '주말 소파 거인' },
];

/** White effect sprites (tinted in code), except the chests. */
export const FX = {
  slash: require<ImageSourcePropType>('../../../assets/art/fx/slash.png'),
  hitSpark: require<ImageSourcePropType>('../../../assets/art/fx/hit_spark.png'),
  sparkle: require<ImageSourcePropType>('../../../assets/art/fx/sparkle.png'),
  lightBurst: require<ImageSourcePropType>('../../../assets/art/fx/light_burst.png'),
  chestClosed: require<ImageSourcePropType>('../../../assets/art/fx/chest_closed.png'),
  chestOpen: require<ImageSourcePropType>('../../../assets/art/fx/chest_open.png'),
} as const;

/** White tab-bar silhouettes, tinted by the tab bar. */
export const TAB_ICON = {
  home: require<ImageSourcePropType>('../../../assets/art/ui/tab_home.png'),
  character: require<ImageSourcePropType>('../../../assets/art/ui/tab_character.png'),
  collection: require<ImageSourcePropType>('../../../assets/art/ui/tab_collection.png'),
  boss: require<ImageSourcePropType>('../../../assets/art/ui/tab_boss.png'),
  report: require<ImageSourcePropType>('../../../assets/art/ui/tab_report.png'),
} as const;

/** Undefined when the server has a collectible this app version has no art for yet. */
export function collectibleImage(id: string): ImageSourcePropType | undefined {
  return COLLECTIBLES[id];
}

export function characterImage(stage: CharacterStage): ImageSourcePropType {
  return CHARACTER[stage];
}

export const RARITY_LABEL: Readonly<Record<Rarity, string>> = {
  common: '일반',
  rare: '레어',
  epic: '에픽',
  legendary: '전설',
};

export const RARITY_COLOR: Readonly<Record<Rarity, string>> = {
  common: '#9aa0a6',
  rare: '#3b82f6',
  epic: '#a855f7',
  legendary: '#f59e0b',
};
