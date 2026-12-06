import type { SupabaseClient } from '@supabase/supabase-js';
import { BALANCE } from '@rpg/core';
import { unwrap } from '../errors';

/** A running digital detox. It cannot be ended or shortened, only extended. */
export interface Detox {
  id: string;
  startedAt: string;
  endsAt: string;
  /** HP this detox has cost so far. */
  hpLost: number;
}

/** Detoxes started in one week (Monday..Sunday game days). */
export interface DetoxWeek {
  count: number;
  minutes: number;
  hpLost: number;
}

interface DetoxRow {
  id: string;
  started_at: string;
  ends_at: string;
  hp_lost: number;
}

const toDetox = (r: DetoxRow): Detox => ({ id: r.id, startedAt: r.started_at, endsAt: r.ends_at, hpLost: r.hp_lost });

function checkMinutes(minutes: number): void {
  if (
    !Number.isInteger(minutes) ||
    minutes <= 0 ||
    minutes % BALANCE.detoxStepMinutes !== 0 ||
    minutes > BALANCE.detoxMaxMinutes
  ) {
    throw new RangeError('invalid detox length');
  }
}

export function createDetoxRepository(sb: SupabaseClient) {
  return {
    /** The running detox, or null. */
    async current(): Promise<Detox | null> {
      const r = unwrap<DetoxRow | null>(await sb.rpc('get_detox'));
      return r ? toDetox(r) : null;
    },

    /** Starts now. Fails with code 55000 while one is running. */
    async start(minutes: number): Promise<Detox> {
      checkMinutes(minutes);
      return toDetox(unwrap<DetoxRow>(await sb.rpc('start_detox', { p_minutes: minutes })));
    },

    /** Adds minutes, up to BALANCE.detoxMaxMinutes in all (code 22023 past that). */
    async extend(minutes: number): Promise<Detox> {
      checkMinutes(minutes);
      return toDetox(unwrap<DetoxRow>(await sb.rpc('extend_detox', { p_minutes: minutes })));
    },

    /** 0 = this week. */
    async week(weeksAgo = 0): Promise<DetoxWeek> {
      const r = unwrap<{ count: number; minutes: number; hp_lost: number }>(
        await sb.rpc('get_detox_week', { p_weeks_ago: weeksAgo }),
      );
      return { count: r.count, minutes: r.minutes, hpLost: r.hp_lost };
    },
  };
}
