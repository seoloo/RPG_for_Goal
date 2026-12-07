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
/** The exam lord's face, for raid rows and badges (docs/ART_PROMPTS_GPT.md 4-4). */
export const RAID_ICON = require<ImageSourcePropType>('../../../assets/art/boss/raid_icon.png');

// Idle-scene art (docs/ART_SPEC_IDLE.md)
export const SCENE = {
  library: require<ImageSourcePropType>('../../../assets/art/scene/library.jpg'),
  dungeon: require<ImageSourcePropType>('../../../assets/art/scene/dungeon.jpg'),
  /** the exam lord's throne hall; the same hall in a red storm while he rages */
  bossArena: require<ImageSourcePropType>('../../../assets/art/scene/boss-arena.jpg'),
  bossArenaEnraged: require<ImageSourcePropType>('../../../assets/art/scene/boss-arena-enraged.jpg'),
  dawn: require<ImageSourcePropType>('../../../assets/art/scene/dawn.jpg'),
} as const;

export interface Monster {
  image: ImageSourcePropType;
  name: string;
  /**
   * How much bigger it stands than the standard boss box. Short, wide art
   * (visible height about 0.6 of the canvas) would otherwise look no taller
   * than the hero.
   */
  size?: number;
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

const raidBoss = {
  sun: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_sun.png'),
  mon: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_mon.png'),
  tue: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_tue.png'),
  wed: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_wed.png'),
  thu: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_thu.png'),
  fri: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_fri.png'),
  sat: require<ImageSourcePropType>('../../../assets/art/raid/bosses/daily_sat.png'),
} as const;

/** "Today's boss", one per weekday (index 0 = Sunday): the regular monsters' king versions (docs/ART_SPEC_RAID.md). */
export const DAILY_BOSSES: readonly Monster[] = [
  { image: raidBoss.sun, name: '졸음 슬라임 킹', size: 1.2 },
  { image: raidBoss.mon, name: '월요병 골렘', size: 1.15 },
  { image: raidBoss.tue, name: '미루기 대왕거북', size: 1.15 },
  { image: raidBoss.wed, name: '잡념 박쥐 군주', size: 1.2 },
  { image: raidBoss.thu, name: '알림 유령 여왕' },
  { image: raidBoss.fri, name: '불금 임프 대장' },
  { image: raidBoss.sat, name: '주말 소파 거인', size: 1.05 },
];

/** Battle stage behind today's boss, one per weekday (index 0 = Sunday), docs/ART_PROMPTS_GPT.md 3장. */
export const DAILY_STAGES: readonly ImageSourcePropType[] = [
  require<ImageSourcePropType>('../../../assets/art/scene/stage_sun.jpg'),
  require<ImageSourcePropType>('../../../assets/art/scene/stage_mon.jpg'),
  require<ImageSourcePropType>('../../../assets/art/scene/stage_tue.jpg'),
  require<ImageSourcePropType>('../../../assets/art/scene/stage_wed.jpg'),
  require<ImageSourcePropType>('../../../assets/art/scene/stage_thu.jpg'),
  require<ImageSourcePropType>('../../../assets/art/scene/stage_fri.jpg'),
  require<ImageSourcePropType>('../../../assets/art/scene/stage_sat.jpg'),
];

/** Shared stages: the clock tower (spare), the ink marsh for overtime fights. */
export const STAGE = {
  clock: require<ImageSourcePropType>('../../../assets/art/scene/stage_clock.jpg'),
  ink: require<ImageSourcePropType>('../../../assets/art/scene/stage_ink.jpg'),
} as const;

/**
 * Overtime foes after today's quota, one per 30-minute block in this order
 * (the overtime XP blocks, at most 8): habits that pull you away from studying.
 */
export const OVERTIME_BOSSES: readonly Monster[] = [
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_scroll_serpent.png'), name: '무한 스크롤 뱀', size: 1.15 },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_excuse_chameleon.png'), name: '핑계 카멜레온', size: 1.2 },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_snack_ogre.png'), name: '야식 오우거' },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_tomorrow_sphinx.png'), name: '내일의 스핑크스', size: 1.15 },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_perfection_knight.png'), name: '완벽주의 거울 기사' },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_cram_minotaur.png'), name: '벼락치기 미노타우로스' },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_wrong_skeleton.png'), name: '오답 해골왕' },
  { image: require<ImageSourcePropType>('../../../assets/art/raid/bosses/boss_burnout_golem.png'), name: '번아웃 잿더미 골렘' },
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

/**
 * Collectible art drawn looking left. In the raid the pets stand left of the
 * boss, so these are mirrored to face it; the rest look right or straight ahead.
 */
const FACES_LEFT: ReadonlySet<string> = new Set(['fox_focus', 'dragon_deadline', 'eraser_mimic', 'lamp_wisp']);

export function collectibleFacesLeft(id: string): boolean {
  return FACES_LEFT.has(id);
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
