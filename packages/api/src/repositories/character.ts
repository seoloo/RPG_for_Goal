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
  hero_id: string | null;
}

/** Why an XP/HP change happened. Which fields are set depends on `reason`. */
export interface StatEventDetail {
  /** distraction: normalized app key such as `web:youtube` */
  appKey?: string;
  /** distraction: minutes used; signal_lost: minutes without signal */
  minutes?: number;
  /** distraction: when the app was opened */
  startedAt?: string;
  /** signal_lost: the gap hit the damage cap, so it was at least `minutes` */
  capped?: boolean;
  goalTitle?: string;
  /** agent_missing(_detox): the PC whose agent stopped answering */
  deviceName?: string;
  targetMinutes?: number;
  studiedMinutes?: number;
  /** day_success / day_fail for the whole day: goals settled, and how many fell short */
  goalCount?: number;
  failedGoals?: number;
  /** whole day: minutes missing on the goals that fell short */
  missingMinutes?: number;
}

export interface StatEvent {
  occurredAt: string;
  xpDelta: number;
  hpDelta: number;
  reason: string;
  detail: StatEventDetail | null;
}

interface StatEventRow {
  occurred_at: string;
  xp_delta: number;
  hp_delta: number;
  reason: string;
  detail: {
    app_key?: string;
    minutes?: number;
    started_at?: string;
    capped?: boolean;
    goal_title?: string;
    device_name?: string | null;
    target_minutes?: number | null;
    studied_minutes?: number | null;
    goal_count?: number;
    failed_goals?: number;
    missing_minutes?: number | null;
  } | null;
}

const toDetail = (d: StatEventRow['detail']): StatEventDetail | null =>
  d
    ? {
        appKey: d.app_key,
        minutes: d.minutes,
        startedAt: d.started_at,
        capped: d.capped,
        goalTitle: d.goal_title,
        deviceName: d.device_name ?? undefined,
        targetMinutes: d.target_minutes ?? undefined,
        studiedMinutes: d.studied_minutes ?? undefined,
        goalCount: d.goal_count,
        failedGoals: d.failed_goals,
        missingMinutes: d.missing_minutes ?? undefined,
      }
    : null;

/** Read-only by design: XP/HP are changed exclusively by the server. */
export function createCharacterRepository(sb: SupabaseClient) {
  return {
    async get(): Promise<CharacterState> {
      const row = unwrap<CharacterRow>(
        await sb.from('character_state').select('level, xp_total, hp, max_hp, streak, deaths, hero_id').single(),
      );
      return {
        level: row.level,
        xpTotal: Number(row.xp_total),
        hp: row.hp,
        maxHp: row.max_hp,
        streak: row.streak,
        deaths: row.deaths,
        heroId: row.hero_id,
      };
    },

    /** Newest first, each with the reason behind it (server: get_stat_history). */
    async recentEvents(limit = 30): Promise<StatEvent[]> {
      const rows = unwrap<StatEventRow[]>(await sb.rpc('get_stat_history', { p_limit: limit }));
      return rows.map((r) => ({
        occurredAt: r.occurred_at,
        xpDelta: r.xp_delta,
        hpDelta: r.hp_delta,
        reason: r.reason,
        detail: toDetail(r.detail),
      }));
    },
  };
}
