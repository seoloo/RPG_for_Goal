import type { Animated } from 'react-native';
import { FX } from '@/features/art/images';
import type { BurstOptions } from '@/features/scene/Particles';
import { screenShake, swing } from '@/features/scene/motion';
import type { Skill } from './skills';

interface Fire {
  fire: (ms?: number) => void;
}

/** What a skill can move on the stage (see useRaidDirector). */
export interface SkillStage {
  boss: { x: number; y: number };
  hero: { x: number; y: number };
  heroMotion: { x: Animated.Value; lean: Animated.Value };
  camera: Animated.ValueXY;
  burst: (o: BurstOptions) => void;
  impact: (amount: number, kind: 'skill' | 'crit', color: string) => void;
  /** slash arcs over the boss, tinted with the skill colour */
  slashes: readonly Fire[];
  /** the light burst behind the boss and the pillar of light, both tinted */
  glow: Fire;
  pillar: Fire;
  /** a screen flash in the skill colour */
  flash: (ms: number) => void;
  later: (fn: () => void, ms: number) => void;
}

const rand = (spread: number) => (Math.random() - 0.5) * spread;

/** Plays one cast of a skill; the damage numbers are cosmetic (power × perHit). */
export function playSkill(skill: Skill, power: number, s: SkillStage): void {
  const { color, icon, hits } = skill;
  const amount = () => power * skill.perHit * (0.9 + Math.random() * 0.2);
  const big = skill.slot === 3;
  const hit = (kind: 'skill' | 'crit' = 'skill') => s.impact(amount(), kind, color);
  /** the closing blow of a top-slot skill */
  const finale = (at: number) =>
    s.later(() => {
      s.glow.fire(900);
      s.flash(420);
      screenShake(s.camera, 12);
      s.burst({ ...s.boss, color, image: icon, count: 14, spread: 150, size: 26, durationMs: 1000 });
    }, at);

  switch (skill.pattern) {
    case 'slashes': {
      swing(s.heroMotion.x, s.heroMotion.lean, 44);
      for (let i = 0; i < hits; i += 1) {
        s.later(() => {
          s.slashes[i % s.slashes.length]?.fire(260);
          s.burst({ ...s.boss, color, image: icon, count: 5, spread: 55, size: 16, durationMs: 400 });
          hit();
        }, 180 + i * 150);
      }
      break;
    }
    case 'volley': {
      // each shot leaves a short trail from the hero to the boss
      for (let i = 0; i < hits; i += 1) {
        const dy = rand(14);
        const start = i * 180;
        [0.2, 0.45, 0.7].forEach((t, k) =>
          s.later(() => {
            const x = s.hero.x + (s.boss.x - s.hero.x) * t;
            const y = s.hero.y - 10 + (s.boss.y - s.hero.y + 10) * t + dy * t;
            s.burst({ x, y, color, image: icon, count: 2, spread: 8, size: 14 + k * 3, durationMs: 260 });
          }, start + k * 70),
        );
        s.later(() => {
          s.burst({ x: s.boss.x, y: s.boss.y + dy, color, image: icon, count: 6, spread: 45, size: 18, durationMs: 420 });
          hit();
        }, start + 240);
      }
      break;
    }
    case 'rain': {
      for (let i = 0; i < hits; i += 1) {
        s.later(() => {
          s.burst({ x: s.boss.x + rand(34), y: s.boss.y - 32, color, image: icon, count: 6, spread: 36, size: 22, fall: 100, durationMs: 700 });
          hit();
        }, i * 200);
      }
      if (big) finale(hits * 200 + 100);
      break;
    }
    case 'orbit': {
      // blasts go round the boss, then the ring closes in
      for (let i = 0; i < hits; i += 1) {
        const a = (i / hits) * Math.PI * 2 - Math.PI / 2;
        s.later(() => {
          s.burst({ x: s.boss.x + Math.cos(a) * 16, y: s.boss.y + Math.sin(a) * 14, color, image: icon, count: 4, spread: 26, size: 18, durationMs: 500 });
          hit();
        }, i * 130);
      }
      s.later(() => {
        s.burst({ ...s.boss, color, image: icon, count: 10, spread: 90, size: 20, durationMs: 650 });
        screenShake(s.camera, 6);
      }, hits * 130 + 60);
      if (big) finale(hits * 130 + 200);
      break;
    }
    case 'quake': {
      swing(s.heroMotion.x, s.heroMotion.lean, 30);
      const ground = s.hero.y + 8;
      for (let i = 0; i < hits; i += 1) {
        const t = (i + 1) / hits;
        s.later(() => {
          const x = s.hero.x + 8 + (s.boss.x - s.hero.x - 8) * t;
          s.burst({ x, y: ground, color, image: icon, count: 5, spread: 30, size: 18, fall: -50, durationMs: 550 });
          screenShake(s.camera, 4 + i * 2);
          if (i === hits - 1) s.burst({ x: s.boss.x, y: ground, color: '#d6c3a1', image: FX.hitSpark, count: 8, spread: 70, size: 16, fall: -30, durationMs: 600 });
          hit(i === hits - 1 ? 'crit' : 'skill');
        }, 200 + i * 140);
      }
      if (big) finale(200 + hits * 140);
      break;
    }
    case 'smash': {
      swing(s.heroMotion.x, s.heroMotion.lean, 70);
      s.later(() => {
        s.glow.fire(700);
        s.slashes[1]?.fire(320);
        screenShake(s.camera, 10);
        s.burst({ ...s.boss, color, image: icon, count: 12, spread: 120, size: 22, durationMs: 700 });
        hit('crit');
      }, 260);
      break;
    }
    case 'pillar': {
      s.pillar.fire(1100);
      s.flash(500);
      s.later(() => {
        screenShake(s.camera, 12);
        s.burst({ ...s.boss, color, image: FX.sparkle, count: 14, spread: 140, size: 26, durationMs: 1000 });
        hit('crit');
      }, 380);
      break;
    }
  }
}
