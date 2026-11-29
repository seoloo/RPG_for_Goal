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
