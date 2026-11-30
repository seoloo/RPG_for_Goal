import { BALANCE } from '@rpg/core';
import type { BossStatus } from '@rpg/api';
import { BOSS, BOSS_ENRAGED, MONSTERS, SCENE } from '@/features/art/images';
import type { ImageSourcePropType } from 'react-native';

export interface TargetHp {
  value: number;
  max: number;
  /** what the bar measures, shown next to it */
  label: string;
}

export interface SceneTarget {
  /** stable id: when it changes mid-fight, the previous target was defeated */
  key: string;
  image: ImageSourcePropType;
  name: string;
  kind: 'monster' | 'boss';
  enraged: boolean;
  hp: TargetHp;
}

export interface SceneSetup {
  background: ImageSourcePropType;
  target: SceneTarget | null;
  /** monsters defeated this session (completed 30-minute blocks) */
  kills: number;
}

function bossHp(boss: BossStatus): TargetHp {
  const hoursLeft = Math.max(0, Math.ceil((boss.totalMinutes - boss.damageMinutes) / 60));
  const hoursTotal = Math.max(1, Math.round(boss.totalMinutes / 60));
  return { value: hoursLeft, max: hoursTotal, label: `${hoursLeft}시간 남음` };
}

/**
 * Who stands opposite the character, and where. With an active boss it is the
 * boss (in the exam hall while studying). Otherwise each 30-minute study block
 * brings the next regular monster, mirroring the focus-combo blocks; its HP is
 * the minutes left in the block.
 * Display only: credited minutes and boss damage come from the server.
 */
export function sceneSetup(bosses: BossStatus[] | null, fighting: boolean, creditedMinutes: number): SceneSetup {
  const blockMinutes = BALANCE.studyBlockMinutes;
  const block = Math.floor(creditedMinutes / blockMinutes);
  const kills = fighting ? block : 0;

  const boss = bosses?.find((b) => b.status === 'active');
  if (boss) {
    return {
      background: fighting ? SCENE.bossArena : SCENE.library,
      kills,
      target: {
        key: `boss-${boss.goalId}`,
        image: boss.enraged ? BOSS_ENRAGED : BOSS,
        name: `시험의 군주 · ${boss.title}`,
        kind: 'boss',
        enraged: boss.enraged,
        hp: bossHp(boss),
      },
    };
  }
  if (!fighting) return { background: SCENE.library, target: null, kills };

  const monster = MONSTERS[block % MONSTERS.length];
  const left = blockMinutes - (creditedMinutes % blockMinutes);
  return {
    background: SCENE.dungeon,
    kills,
    target: monster
      ? {
          key: `block-${block}`,
          image: monster.image,
          name: monster.name,
          kind: 'monster',
          enraged: false,
          hp: { value: left, max: blockMinutes, label: `${left}분 남음` },
        }
      : null,
  };
}
