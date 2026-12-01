import type { ImageSourcePropType } from 'react-native';
import { FX } from '@/features/art/images';

export type SkillId = 'triple' | 'storm' | 'focus' | 'pass';

export interface Skill {
  id: SkillId;
  name: string;
  /** level needed to unlock (cosmetic: skills add effects, never study credit) */
  level: number;
  cooldownMs: number;
  icon: ImageSourcePropType;
  color: string;
  /** shown damage as a multiple of one second of power, per hit */
  hits: number;
  perHit: number;
}

/** Auto-cast skills of the home raid. Visual only; they unlock with the character stages. */
export const SKILLS: readonly Skill[] = [
  { id: 'triple', name: '집중 베기', level: 1, cooldownMs: 5000, icon: FX.slash, color: '#fde68a', hits: 3, perHit: 1.2 },
  { id: 'storm', name: '암기 폭풍', level: 5, cooldownMs: 9000, icon: FX.sparkle, color: '#a5b4fc', hits: 4, perHit: 1.5 },
  { id: 'focus', name: '몰입의 일격', level: 10, cooldownMs: 14000, icon: FX.hitSpark, color: '#fb923c', hits: 1, perHit: 9 },
  { id: 'pass', name: '합격의 빛', level: 20, cooldownMs: 22000, icon: FX.lightBurst, color: '#fcd34d', hits: 1, perHit: 16 },
];
