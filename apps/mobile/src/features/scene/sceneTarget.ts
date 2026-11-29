import type { BossStatus } from '@rpg/api';
import { BOSS, BOSS_ENRAGED } from '@/features/art/images';
import type { SceneTarget } from './BattleScene';

/**
 * Who stands opposite the character: the active boss if there is one; while
 * studying without a boss, a stand-in until the regular monster art arrives
 * (docs/ART_SPEC_IDLE.md).
 */
export function sceneTarget(bosses: BossStatus[] | null, fighting: boolean): SceneTarget | null {
  const boss = bosses?.find((b) => b.status === 'active');
  if (boss) return { image: boss.enraged ? BOSS_ENRAGED : BOSS, name: `시험의 군주 · ${boss.title}` };
  return fighting ? { image: BOSS, name: '훈련용 허수아비' } : null;
}
