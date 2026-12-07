import type { ImageSourcePropType } from 'react-native';
import { isHeroId, type HeroId } from '@rpg/core';
import { FX } from '@/features/art/images';

/**
 * How a skill plays out on screen (see skillFx.ts):
 * - slashes: quick arcs across the boss
 * - volley: shots flying from the hero to the boss
 * - rain: things falling on the boss from above
 * - orbit: a ring of blasts around the boss
 * - quake: a shockwave rolling along the ground
 * - smash: one big blow with a light burst
 * - pillar: a pillar of light from the sky
 * Level-30 ultimates only:
 * - meteor: one huge thing crashes down onto the boss
 * - barrage: shots from the hero and from the sky at once, very fast
 * - nova: rings of blasts spreading out from the boss
 */
export type SkillPattern =
  | 'slashes'
  | 'volley'
  | 'rain'
  | 'orbit'
  | 'quake'
  | 'smash'
  | 'pillar'
  | 'meteor'
  | 'barrage'
  | 'nova';

export interface Skill {
  /** slot 0-4: unlock level, cooldown and shown damage come from the slot */
  slot: number;
  name: string;
  /** level needed to unlock (cosmetic: skills add effects, never study credit) */
  level: number;
  cooldownMs: number;
  pattern: SkillPattern;
  /** the particle the skill throws, also its slot icon */
  icon: ImageSourcePropType;
  color: string;
  hits: number;
  /** shown damage per hit, as a multiple of one second of power */
  perHit: number;
}

type Def = readonly [name: string, pattern: SkillPattern, icon: keyof typeof ICON, color: string, hits: number];

const ICON = { slash: FX.slash, spark: FX.hitSpark, star: FX.sparkle, light: FX.lightBurst } as const;
const SLOT_LEVEL = [1, 5, 10, 20, 30] as const;
const SLOT_COOLDOWN_MS = [5000, 9000, 14000, 22000, 32000] as const;
/** total shown damage of one cast per slot, split over its hits */
const SLOT_POWER = [3.6, 6, 9, 16, 28] as const;
/** slots from here on end with a big closing blow */
export const FINALE_SLOT = 3;

/** Before the first hero pick. */
const LEGACY: readonly Def[] = [
  ['집중 베기', 'slashes', 'slash', '#fde68a', 3],
  ['암기 폭풍', 'rain', 'star', '#a5b4fc', 4],
  ['몰입의 일격', 'smash', 'spark', '#fb923c', 1],
  ['합격의 빛', 'pillar', 'light', '#fcd34d', 1],
  ['합격 선언', 'meteor', 'light', '#fef3c7', 1],
];

/** Each hero's own five skills (the fifth, Lv.30, is its ultimate): same slots and numbers, different look. */
const HERO_SKILLS: Readonly<Record<HeroId, readonly Def[]>> = {
  ink_mage: [
    ['잉크 화살', 'volley', 'star', '#a78bfa', 3],
    ['먹물 소나기', 'rain', 'spark', '#818cf8', 4],
    ['번지는 마법진', 'orbit', 'star', '#c084fc', 5],
    ['대서사 낙인', 'pillar', 'light', '#e879f9', 1],
    ['잉크 대해일', 'barrage', 'spark', '#7c3aed', 10],
  ],
  book_knight: [
    ['펜촉 찌르기', 'slashes', 'spark', '#93c5fd', 3],
    ['방패 돌진', 'smash', 'spark', '#60a5fa', 1],
    ['서책 진동', 'quake', 'star', '#fbbf24', 4],
    ['성좌의 수호', 'pillar', 'light', '#fde68a', 1],
    ['성전 낙하', 'meteor', 'light', '#fbbf24', 1],
  ],
  fox_scholar: [
    ['여우불', 'volley', 'star', '#fb923c', 3],
    ['두루마리 회오리', 'orbit', 'slash', '#f87171', 5],
    ['붉은 주석', 'slashes', 'slash', '#ef4444', 3],
    ['여우불 비', 'rain', 'star', '#fdba74', 6],
    ['구미호 강림', 'nova', 'star', '#f97316', 9],
  ],
  clockwork_doll: [
    ['톱니 던지기', 'volley', 'spark', '#f59e0b', 4],
    ['태엽 연타', 'slashes', 'slash', '#fbbf24', 3],
    ['증기 폭발', 'smash', 'light', '#fcd34d', 1],
    ['시계탑 종소리', 'quake', 'spark', '#d97706', 5],
    ['시간 정지', 'nova', 'spark', '#facc15', 8],
  ],
  night_pilgrim: [
    ['등불 섬광', 'smash', 'star', '#fde68a', 1],
    ['반딧불 행렬', 'volley', 'star', '#fef08a', 5],
    ['황혼의 고리', 'orbit', 'star', '#818cf8', 6],
    ['별불 강림', 'pillar', 'light', '#a5b4fc', 1],
    ['새벽의 순례', 'barrage', 'star', '#fde047', 10],
  ],
  cat_thief: [
    ['갈피 난도질', 'slashes', 'slash', '#fb7185', 3],
    ['단검 투척', 'volley', 'slash', '#f43f5e', 4],
    ['그림자 분신', 'orbit', 'slash', '#be123c', 5],
    ['천 갈래 갈피', 'rain', 'slash', '#fda4af', 7],
    ['그림자 난무', 'barrage', 'slash', '#e11d48', 12],
  ],
  map_explorer: [
    ['나침반 던지기', 'volley', 'spark', '#34d399', 2],
    ['지진 측량', 'quake', 'spark', '#ca8a04', 4],
    ['지도 펼치기', 'orbit', 'star', '#fcd34d', 6],
    ['대지의 길', 'pillar', 'light', '#4ade80', 1],
    ['대륙 낙하', 'meteor', 'spark', '#16a34a', 1],
  ],
  paper_samurai: [
    ['종이 베기', 'slashes', 'slash', '#f8fafc', 3],
    ['종이학 떼', 'volley', 'star', '#fecaca', 5],
    ['접지 일섬', 'smash', 'slash', '#e2e8f0', 1],
    ['천 장 종이비', 'rain', 'slash', '#fca5a5', 8],
    ['천지 일도', 'nova', 'slash', '#f8fafc', 8],
  ],
  star_astrologer: [
    ['별똥 화살', 'volley', 'star', '#67e8f9', 3],
    ['유성우', 'rain', 'star', '#a5f3fc', 5],
    ['별자리 고리', 'orbit', 'star', '#c4b5fd', 7],
    ['초신성', 'pillar', 'light', '#e0e7ff', 1],
    ['별의 종말', 'meteor', 'light', '#67e8f9', 1],
  ],
  mushroom_druid: [
    ['포자 터뜨리기', 'smash', 'star', '#86efac', 1],
    ['버섯 소나기', 'rain', 'star', '#f9a8d4', 5],
    ['덩굴 흔들기', 'quake', 'spark', '#4ade80', 4],
    ['숲의 개화', 'orbit', 'star', '#bef264', 8],
    ['세계수 각성', 'nova', 'star', '#22c55e', 10],
  ],
};

function build(defs: readonly Def[]): readonly Skill[] {
  return defs.map(([name, pattern, icon, color, hits], slot) => ({
    slot,
    name,
    level: SLOT_LEVEL[slot] ?? 1,
    cooldownMs: SLOT_COOLDOWN_MS[slot] ?? 10000,
    pattern,
    icon: ICON[icon],
    color,
    hits,
    perHit: (SLOT_POWER[slot] ?? 4) / hits,
  }));
}

const BUILT = new Map<string, readonly Skill[]>();

/** The auto-cast skills of the hero in play. Visual only. */
export function skillsOf(heroId: string | null): readonly Skill[] {
  const key = isHeroId(heroId) ? heroId : 'legacy';
  let skills = BUILT.get(key);
  if (!skills) {
    skills = build(isHeroId(heroId) ? HERO_SKILLS[heroId] : LEGACY);
    BUILT.set(key, skills);
  }
  return skills;
}
