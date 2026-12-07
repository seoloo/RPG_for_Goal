import type { HeroId } from '@rpg/core';

export interface HeroInfo {
  name: string;
  blurb: string;
  /** title of each look (Lv.1, 5, 10 … 30), from .art/inbox/heroes/README.md */
  titles: readonly string[];
}

/** Names, one-liners and look titles from the Codex sheets (.art/inbox/player-concepts, .art/inbox/heroes). */
export const HERO_INFO: Readonly<Record<HeroId, HeroInfo>> = {
  ink_mage: {
    name: '잉크 마법사',
    blurb: '끝이 말린 큰 모자와 자줏빛 잉크병 지팡이를 든 마법사.',
    titles: ['견습술사', '잉크술사', '잉크법사', '황동술사', '잉크대가', '잉크명장', '잉크현자'],
  },
  book_knight: {
    name: '꼬마 책기사',
    blurb: '작은 책 방패와 펜촉 창을 든 단단한 기사.',
    titles: ['견습기사', '방패기사', '펜촉기사', '청빛기사', '서책수호', '황금기사', '서책성좌'],
  },
  fox_scholar: {
    name: '붉은 여우 학자',
    blurb: '꼬리에 두루마리를 매단 여우 귀 학자.',
    titles: ['견습학자', '문헌학도', '기록학자', '홍의학자', '문헌지기', '황금학자', '여우현자'],
  },
  clockwork_doll: {
    name: '태엽 인형',
    blurb: '등에 큰 태엽 열쇠를 단 구리빛 인형.',
    titles: ['견습인형', '태엽일꾼', '톱니장인', '구리인형', '태엽수호', '황동명장', '태엽거장'],
  },
  night_pilgrim: {
    name: '밤길 순례자',
    blurb: '후드를 쓰고 작은 등불을 든 순례자.',
    titles: ['밤길견습', '등불지기', '밤길순례', '황혼행자', '밤길수호', '별불지기', '밤길현자'],
  },
  cat_thief: {
    name: '고양이탈 도적',
    blurb: '고양이탈을 쓰고 책갈피 단검을 든 도적.',
    titles: ['견습도적', '책갈피꾼', '갈피도적', '붉은그늘', '쌍갈피꾼', '그늘명인', '갈피전설'],
  },
  map_explorer: {
    name: '지도 탐험가',
    blurb: '지도 배낭을 메고 나침반을 읽는 탐험가.',
    titles: ['초행자', '지도지기', '길잡이', '나침명인', '대지탐험', '지도대가', '지도현자'],
  },
  paper_samurai: {
    name: '종이갑옷 무사',
    blurb: '접은 종이 투구와 각진 종이 검을 든 무사.',
    titles: ['견습무사', '종이검객', '접지검객', '종이수호', '접지무장', '종이명장', '종이검성'],
  },
  star_astrologer: {
    name: '별빛 점성술사',
    blurb: '작은 망원경과 별지도를 지닌 점성술사.',
    titles: ['별빛견습', '별길학도', '관측술사', '밤하늘꾼', '초승술사', '별길명인', '별빛현자'],
  },
  mushroom_druid: {
    name: '버섯숲 드루이드',
    blurb: '버섯 모자와 이끼 망토, 식물 노트를 지닌 드루이드.',
    titles: ['숲길견습', '이끼지기', '표본학자', '버섯수호', '숲빛행자', '압화대가', '버섯현자'],
  },
};
