import { BALANCE } from '@rpg/core';
import type { BossStatus } from '@rpg/api';
import { BOSS, BOSS_ENRAGED, MONSTERS, SCENE } from '@/features/art/images';
import type { ImageSourcePropType } from 'react-native';

export interface SceneTarget {
  /** stable id: when it changes mid-fight, the previous target was defeated */
  key: string;
  image: ImageSourcePropType;
  name: string;
}

export interface SceneSetup {
  background: ImageSourcePropType;
  target: SceneTarget | null;
}

/**
 * Who stands opposite the character, and where. With an active boss it is the
 * boss (in the exam hall while studying). Otherwise each 30-minute study block
 * brings the next regular monster, mirroring the focus-combo blocks.
 * Display only: credited minutes come from the server.
 */
export function sceneSetup(bosses: BossStatus[] | null, fighting: boolean, creditedMinutes: number): SceneSetup {
  const boss = bosses?.find((b) => b.status === 'active');
  if (boss) {
    return {
      background: fighting ? SCENE.bossArena : SCENE.library,
      target: {
        key: `boss-${boss.goalId}`,
        image: boss.enraged ? BOSS_ENRAGED : BOSS,
        name: `시험의 군주 · ${boss.title}`,
      },
    };
  }
  if (!fighting) return { background: SCENE.library, target: null };

  const block = Math.floor(creditedMinutes / BALANCE.studyBlockMinutes);
  const monster = MONSTERS[block % MONSTERS.length];
  return {
    background: SCENE.dungeon,
    target: monster ? { key: `block-${block}`, image: monster.image, name: monster.name } : null,
  };
}
