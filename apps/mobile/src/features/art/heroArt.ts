import type { HeroId } from '@rpg/core';
import type { ImageSourcePropType } from 'react-native';

/**
 * Hero sprites, cut from the Codex concept sheets (docs/ART_PROMPTS_GPT.md 5장):
 * `base` is the Lv.1 look, `legend` the Lv.30 one. The full set of looks every
 * 5 levels replaces these once it is drawn.
 */
export const HERO_ART: Readonly<Record<HeroId, { base: ImageSourcePropType; legend: ImageSourcePropType }>> = {
  ink_mage: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/ink_mage/legend.png'),
  },
  book_knight: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/book_knight/legend.png'),
  },
  fox_scholar: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/fox_scholar/legend.png'),
  },
  clockwork_doll: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/clockwork_doll/legend.png'),
  },
  night_pilgrim: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/night_pilgrim/legend.png'),
  },
  cat_thief: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/cat_thief/legend.png'),
  },
  map_explorer: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/map_explorer/legend.png'),
  },
  paper_samurai: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/paper_samurai/legend.png'),
  },
  star_astrologer: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/star_astrologer/legend.png'),
  },
  mushroom_druid: {
    base: require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/base.png'),
    legend: require<ImageSourcePropType>('../../../assets/art/heroes/mushroom_druid/legend.png'),
  },
};
