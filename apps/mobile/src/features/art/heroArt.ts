import type { HeroId } from '@rpg/core';
import type { ImageSourcePropType } from 'react-native';

export interface HeroArt {
  /** one look per HERO_LOOK_LEVELS entry (Lv.1, 5, 10 … 30) */
  stages: readonly ImageSourcePropType[];
  /** the death scene */
  dead: ImageSourcePropType;
}

/** Hero sprites drawn by Codex (docs/ART_PROMPTS_GPT.md 5장). */
export const HERO_ART: Readonly<Record<HeroId, HeroArt>> = {
  ink_mage: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/dead.png'),
  },
  book_knight: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/dead.png'),
  },
  fox_scholar: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/dead.png'),
  },
  clockwork_doll: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/dead.png'),
  },
  night_pilgrim: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/dead.png'),
  },
  cat_thief: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/dead.png'),
  },
  map_explorer: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/dead.png'),
  },
  paper_samurai: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/dead.png'),
  },
  star_astrologer: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/dead.png'),
  },
  mushroom_druid: {
    stages: [
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-1.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-2.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-3.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-4.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-5.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-6.png'),
      require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/stage-7.png'),
    ],
    dead: require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/dead.png'),
  },
};
