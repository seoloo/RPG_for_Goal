import { isHeroId, type HeroId } from '@rpg/core';

export interface HeroInfo {
  name: string;
  blurb: string;
}

/** Names and one-liners from the Codex concept sheets (.art/inbox/player-concepts/README.md). */
export const HERO_INFO: Readonly<Record<HeroId, HeroInfo>> = {
  ink_mage: { name: '잉크 마법사', blurb: '끝이 말린 큰 모자와 자줏빛 잉크병 지팡이를 든 마법사.' },
  book_knight: { name: '꼬마 책기사', blurb: '작은 책 방패와 펜촉 창을 든 단단한 기사.' },
  fox_scholar: { name: '붉은 여우 학자', blurb: '꼬리에 두루마리를 매단 여우 귀 학자.' },
  clockwork_doll: { name: '태엽 인형', blurb: '등에 큰 태엽 열쇠를 단 구리빛 인형.' },
  night_pilgrim: { name: '밤길 순례자', blurb: '후드를 쓰고 작은 등불을 든 순례자.' },
  cat_thief: { name: '고양이탈 도적', blurb: '고양이탈을 쓰고 책갈피 단검을 든 도적.' },
  map_explorer: { name: '지도 탐험가', blurb: '지도 배낭을 메고 나침반을 읽는 탐험가.' },
  paper_samurai: { name: '종이갑옷 무사', blurb: '접은 종이 투구와 각진 종이 검을 든 무사.' },
  star_astrologer: { name: '별빛 점성술사', blurb: '작은 망원경과 별지도를 지닌 점성술사.' },
  mushroom_druid: { name: '버섯숲 드루이드', blurb: '버섯 모자와 이끼 망토, 식물 노트를 지닌 드루이드.' },
};

export function heroName(id: string | null): string | null {
  return isHeroId(id) ? HERO_INFO[id].name : null;
}
