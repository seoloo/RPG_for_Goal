import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { FX } from '@/features/art/images';
import { useParticles } from '@/features/scene/Particles';
import { DASH_HIT_MS, NATIVE, flash, knockback, screenShake, shake, swing } from '@/features/scene/motion';
import { useDamageNumbers } from './DamageNumbers';
import { formatDamage, type Foe } from './raidModel';
import { playSkill } from './skillFx';
import { skillsOf, type Skill } from './skills';

const ATTACK_EVERY_MS = 900;
/** Each pet attacks on its own rhythm: every PET_EVERY_MS + index * PET_STAGGER_MS. */
const PET_EVERY_MS = 3600;
const PET_STAGGER_MS = 500;
const CRIT_CHANCE = 0.15;

/** Where things stand in the arena, in % of its box (see BossArena layout). */
export const SPOT = {
  boss: { x: 63, y: 58 },
  hero: { x: 30, y: 63 },
} as const;

export interface FallenFoe {
  foe: Foe;
  id: number;
}

function useBurstValue() {
  const v = useRef(new Animated.Value(0)).current;
  const fire = useCallback(
    (ms = 380) => {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
    },
    [v],
  );
  return { v, fire };
}

/**
 * Choreography of the home raid. Every hit is motion; the boss HP bar moves
 * only with the raid clock (server values plus a capped prediction), and the
 * numbers are that same study time in "power" units with cosmetic jitter.
 */
export function useRaidDirector({
  front,
  fighting,
  power,
  level,
  hp,
  allies,
  running,
  heroId,
}: {
  front: Foe | null;
  fighting: boolean;
  power: number;
  level: number;
  hp: number;
  /** the pets fighting along, by their colour (rarity) */
  allies: readonly string[];
  running: boolean;
  /** the hero in play picks the skill set (looks only) */
  heroId: string | null;
}) {
  const skills = skillsOf(heroId);
  const hero = {
    x: useRef(new Animated.Value(0)).current,
    lean: useRef(new Animated.Value(0)).current,
    hurt: useRef(new Animated.Value(0)).current,
  };
  const boss = {
    x: useRef(new Animated.Value(0)).current,
    white: useRef(new Animated.Value(0)).current,
    enter: useRef(new Animated.Value(1)).current,
  };
  const camera = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const redFlash = useRef(new Animated.Value(0)).current;
  const goldFlash = useRef(new Animated.Value(0)).current;
  const leave = useRef(new Animated.Value(0)).current;
  const fx = {
    slash: [useBurstValue(), useBurstValue(), useBurstValue()] as const,
    /** skill arcs, drawn in the skill colour */
    skillSlash: [useBurstValue(), useBurstValue(), useBurstValue()] as const,
    spark: useBurstValue(),
    burst: useBurstValue(),
    pillar: useBurstValue(),
    banner: useBurstValue(),
  };
  /** how many times each skill slot's cooldown has restarted in this fight (0 = idle) */
  const [cooldowns, setCooldowns] = useState<Partial<Record<number, number>>>({});
  /** colour of the last big effect (skill glow, pillar, flash, skill arcs) */
  const [tint, setTint] = useState('#fde68a');
  const [fallen, setFallen] = useState<FallenFoe | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  /** attacks per pet in this fight; each bump sends that pet dashing */
  const [petStrikes, setPetStrikes] = useState<number[]>([]);
  const numbers = useDamageNumbers();
  const particles = useParticles();
  const { pop } = numbers;
  const burst = particles.fire;

  const active = running && fighting && !!front && front.hp > 0;
  const frontKey = front?.key ?? null;

  /** One blow landing on the boss. */
  const impact = useCallback(
    (amount: number, kind: 'hit' | 'crit' | 'skill' | 'ally', color?: string) => {
      knockback(boss.x, kind === 'hit' || kind === 'ally' ? 10 : 22);
      flash(boss.white, kind === 'hit' || kind === 'ally' ? 140 : 220);
      pop(formatDamage(amount), kind, SPOT.boss.x, SPOT.boss.y - 8, color);
    },
    [boss.x, boss.white, pop],
  );

  // Basic attacks.
  useEffect(() => {
    if (!active) return;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    let n = 0;
    const loop = setInterval(() => {
      n += 1;
      const landsIn = swing(hero.x, hero.lean, 26);
      timers.push(
        setTimeout(() => {
          const crit = Math.random() < CRIT_CHANCE;
          const amount = power * (ATTACK_EVERY_MS / 1000) * (0.85 + Math.random() * 0.3) * (crit ? 2 : 1);
          fx.slash[n % 3]?.fire(300);
          if (crit) {
            fx.spark.fire(360);
            screenShake(camera, 4);
          }
          burst({ ...SPOT.boss, color: crit ? '#fde047' : '#fff7d6', image: FX.hitSpark, count: crit ? 7 : 4, spread: crit ? 70 : 40, size: crit ? 18 : 13, durationMs: 420 });
          impact(amount, crit ? 'crit' : 'hit');
        }, landsIn),
      );
      if (timers.length > 8) timers.splice(0, timers.length - 8);
    }, ATTACK_EVERY_MS);
    return () => {
      clearInterval(loop);
      timers.forEach(clearTimeout);
    };
    // fx/hero/boss only hold stable Animated values.
  }, [active, power, impact, burst, camera]);

  // Skill choreography runs on short timers; drop them when the screen goes away.
  const skillTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = skillTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);
  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      skillTimers.current.delete(t);
      fn();
    }, ms);
    skillTimers.current.add(t);
  }, []);

  const cast = useCallback(
    (skill: Skill) => {
      pop(`${skill.name}!`, 'banner', SPOT.hero.x + 6, SPOT.hero.y - 26, skill.color);
      setTint(skill.color);
      playSkill(skill, power, {
        boss: SPOT.boss,
        hero: SPOT.hero,
        heroMotion: hero,
        camera,
        burst,
        impact,
        slashes: fx.skillSlash,
        glow: fx.burst,
        pillar: fx.pillar,
        flash: (ms) => flash(goldFlash, ms),
        later,
      });
    },
    // fx/hero only hold stable Animated values.
    [power, impact, burst, camera, goldFlash, pop, later],
  );

  // Skills fire on their own as soon as their cooldown runs out (idle-game AUTO).
  // Plain timers: the cooldown curtain is a CSS animation restarted per cycle.
  useEffect(() => {
    if (!active) {
      setCooldowns({});
      return;
    }
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    skills.forEach((skill, i) => {
      if (level < skill.level) return;
      const run = () => {
        setCooldowns((c) => ({ ...c, [skill.slot]: (c[skill.slot] ?? 0) + 1 }));
        timers.push(
          setTimeout(() => {
            cast(skill);
            run();
          }, skill.cooldownMs),
        );
        if (timers.length > 16) timers.splice(0, timers.length - 16);
      };
      // Stagger the first casts so skills do not all go off together.
      timers.push(setTimeout(run, i * 1300));
    });
    return () => timers.forEach(clearTimeout);
  }, [active, level, cast, skills]);

  // Pets dash in one after another; the hit lands when the dash reaches the boss.
  const allyKey = allies.join(',');
  useEffect(() => {
    if (!active || allyKey === '') return;
    const colors = allyKey.split(',');
    const timers: ReturnType<typeof setTimeout>[] = [];
    const loops: ReturnType<typeof setInterval>[] = [];
    const strike = (i: number, color: string) => {
      setPetStrikes((s) => {
        const next = [...s];
        next[i] = (next[i] ?? 0) + 1;
        return next;
      });
      timers.push(
        setTimeout(() => {
          const at = { x: SPOT.boss.x - 8, y: SPOT.boss.y + 2 };
          burst({ ...at, color, image: FX.hitSpark, count: 6, spread: 48, size: 18, durationMs: 420 });
          burst({ ...at, color, image: FX.sparkle, count: 4, spread: 30, size: 14, durationMs: 520, fall: 20 });
          impact(power * (1.2 + Math.random() * 0.6), 'ally', color);
        }, DASH_HIT_MS),
      );
    };
    colors.forEach((color, i) => {
      timers.push(
        setTimeout(() => {
          strike(i, color);
          loops.push(setInterval(() => strike(i, color), PET_EVERY_MS + i * PET_STAGGER_MS));
        }, 1500 + i * 1100),
      );
    });
    return () => {
      timers.forEach(clearTimeout);
      loops.forEach(clearInterval);
    };
  }, [active, allyKey, power, impact, burst]);

  // A foe change mid-fight means the last one went down.
  const lastFront = useRef<Foe | null>(null);
  useEffect(() => {
    const prev = lastFront.current;
    lastFront.current = front;
    if (!prev || prev.key === frontKey) return;
    if (fighting) {
      setFallen({ foe: prev, id: Date.now() });
      leave.setValue(0);
      Animated.timing(leave, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(
        () => setFallen(null),
      );
      setBanner(
        prev.fallLine ??
          (prev.kind === 'daily' ? '오늘의 보스 처치!' : prev.kind === 'raid' ? '시험의 군주 격파!' : '추가 전투 승리!'),
      );
      fx.banner.fire(2200);
      setTint('#fde68a');
      fx.burst.fire(1200);
      flash(goldFlash, 400);
      screenShake(camera, 12);
      burst({ ...SPOT.boss, color: '#fcd34d', image: FX.sparkle, count: 16, spread: 160, size: 28, durationMs: 1200 });
    }
    if (front) {
      boss.enter.setValue(0);
      Animated.sequence([
        Animated.delay(fighting ? 900 : 0),
        Animated.spring(boss.enter, { toValue: 1, friction: 6, useNativeDriver: NATIVE }),
      ]).start();
    }
    // Only the key matters: the foe object is rebuilt on every clock tick.
  }, [frontKey]);

  // HP changes reported by the server.
  const lastHp = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastHp.current;
    lastHp.current = hp;
    if (prev === null || prev === hp) return;
    const delta = hp - prev;
    if (delta < 0) {
      shake(hero.x, 10);
      flash(hero.hurt, 300);
      flash(redFlash, 420);
      screenShake(camera, 6);
      pop(`HP ${delta}`, 'hurt', SPOT.hero.x, SPOT.hero.y - 20);
    } else {
      burst({ ...SPOT.hero, color: '#86efac', image: FX.sparkle, count: 6, spread: 50, size: 20, fall: -30 });
      pop(`HP +${delta}`, 'heal', SPOT.hero.x, SPOT.hero.y - 20);
    }
  }, [hp]);

  return { hero, boss, camera, redFlash, goldFlash, leave, fx, skills, cooldowns, tint, fallen, banner, numbers, particles, petStrikes };
}
