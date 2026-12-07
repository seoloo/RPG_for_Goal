import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrap } from '../errors';

interface HeroRow {
  hero_id: string;
  level: number;
  xp_total: number;
  hp: number;
  max_hp: number;
}

interface PickRow {
  hero_id: string | null;
  level: number;
  xp_total: number;
  hp: number;
  max_hp: number;
  next_hero_id: string | null;
  next_hero_from: string | null;
}

export interface Hero {
  id: string;
  level: number;
  xpTotal: number;
  hp: number;
  maxHp: number;
}

export interface HeroRoster {
  /** hero playing now; null until the first pick */
  current: string | null;
  /** hero taking over on `nextFrom` (a game day), if one is picked */
  next: string | null;
  nextFrom: string | null;
  /** unlocked heroes, the current one with its live numbers */
  heroes: Hero[];
}

const toHero = (r: HeroRow): Hero => ({
  id: r.hero_id,
  level: r.level,
  xpTotal: Number(r.xp_total),
  hp: r.hp,
  maxHp: r.max_hp,
});

/** Read-only roster plus the two server rules that change it (choose_hero, unlock_hero). */
export function createHeroRepository(sb: SupabaseClient) {
  return {
    async roster(): Promise<HeroRoster> {
      const [pick, rows] = await Promise.all([
        sb
          .from('character_state')
          .select('hero_id, level, xp_total, hp, max_hp, next_hero_id, next_hero_from')
          .single()
          .then((r) => unwrap<PickRow>(r)),
        sb
          .from('heroes')
          .select('hero_id, level, xp_total, hp, max_hp')
          .order('unlocked_at')
          .then((r) => unwrap<HeroRow[]>(r)),
      ]);
      // the current hero's row is a copy from its last swap: show the live numbers
      const heroes = rows.map((r) => (r.hero_id === pick.hero_id ? toHero({ ...pick, hero_id: r.hero_id }) : toHero(r)));
      return { current: pick.hero_id, next: pick.next_hero_id, nextFrom: pick.next_hero_from, heroes };
    },

    /** Returns the game day the pick applies from (today for the first pick, else tomorrow). */
    async choose(heroId: string): Promise<string> {
      return unwrap<string>(await sb.rpc('choose_hero', { p_hero: heroId }));
    },

    async unlock(heroId: string): Promise<void> {
      unwrap<null>(await sb.rpc('unlock_hero', { p_hero: heroId }));
    },
  };
}
