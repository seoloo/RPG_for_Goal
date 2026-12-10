import { useEffect } from 'react';
import { playAttack, type AttackMove, type HeroMotion } from './heroAttack';

export const ATTACK_EVERY_MS = 900;
const CRIT_CHANCE = 0.15;
const FLURRY_CHANCE = 0.3;

/** One blow of a basic attack, at the moment it connects. */
export interface Blow {
  amount: number;
  crit: boolean;
  /** which of the slash arcs to draw */
  arc: number;
}

/** The hero's endless basic attacks. A critical one is always the leaping slam. */
export function useBasicAttacks({
  active,
  power,
  reach,
  motion,
  onBlow,
}: {
  active: boolean;
  power: number;
  /** px from the hero to the boss */
  reach: number;
  motion: HeroMotion;
  onBlow: (blow: Blow) => void;
}): void {
  useEffect(() => {
    if (!active) return;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    let arc = 0;
    const loop = setInterval(() => {
      const crit = Math.random() < CRIT_CHANCE;
      const move: AttackMove = crit ? 'leap' : Math.random() < FLURRY_CHANCE ? 'flurry' : 'dash';
      const total = power * (ATTACK_EVERY_MS / 1000) * (0.85 + Math.random() * 0.3) * (crit ? 2 : 1);
      const hits = playAttack(motion, move, reach);
      for (const at of hits) {
        arc += 1;
        const blow = { amount: total / hits.length, crit, arc };
        timers.push(setTimeout(() => onBlow(blow), at));
      }
      if (timers.length > 12) timers.splice(0, timers.length - 12);
    }, ATTACK_EVERY_MS);
    return () => {
      clearInterval(loop);
      timers.forEach(clearTimeout);
    };
  }, [active, power, reach, motion, onBlow]);
}
