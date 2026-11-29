import type { SupabaseClient } from '@supabase/supabase-js';
import type { CharacterState } from '@rpg/core';
import { unwrap } from '../errors';

interface CharacterRow {
  level: number;
  xp_total: number;
  hp: number;
  max_hp: number;
  streak: number;
  deaths: number;
}

export interface StatEvent {
  occurredAt: string;
  xpDelta: number;
  hpDelta: number;
  reason: string;
}

/** Read-only by design: XP/HP are changed exclusively by the server. */
export function createCharacterRepository(sb: SupabaseClient) {
  return {
    async get(): Promise<CharacterState> {
      const row = unwrap<CharacterRow>(
        await sb.from('character_state').select('level, xp_total, hp, max_hp, streak, deaths').single(),
      );
      return {
        level: row.level,
        xpTotal: Number(row.xp_total),
        hp: row.hp,
        maxHp: row.max_hp,
        streak: row.streak,
        deaths: row.deaths,
      };
    },

    async recentEvents(limit = 30): Promise<StatEvent[]> {
      const rows = unwrap<Array<{ occurred_at: string; xp_delta: number; hp_delta: number; reason: string }>>(
        await sb
          .from('stat_events')
          .select('occurred_at, xp_delta, hp_delta, reason')
          .order('occurred_at', { ascending: false })
          .limit(limit),
      );
      return rows.map((r) => ({
        occurredAt: r.occurred_at,
        xpDelta: r.xp_delta,
        hpDelta: r.hp_delta,
        reason: r.reason,
      }));
    },
  };
}
