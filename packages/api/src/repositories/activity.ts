import type { SupabaseClient } from '@supabase/supabase-js';
import type { ActivityCategory, ActivitySegment } from '@rpg/core';
import { unwrap } from '../errors';

const MAX_BATCH = 200;

/** When the desktop blocker should act, decided by the server (session, or open quota in hard mode). */
export interface BlockingState {
  block: boolean;
  /** App keys classified as distraction today, e.g. `web:youtube`, `win:steam.exe`. */
  distractionKeys: string[];
}

/** Hard mode: distractions also cost HP and are blocked outside a session until today's quota is done. */
export interface HardMode {
  /** In force for the current game day. */
  today: boolean;
  /** The latest choice. */
  chosen: boolean;
  /** Game day the latest choice applies from (ISO date), null if never changed. */
  appliesFrom: string | null;
}

export function createActivityRepository(sb: SupabaseClient) {
  return {
    /**
     * Sends foreground segments. Only normalized app keys and timestamps are
     * sent (no titles, no URLs). The server classifies and charges HP.
     * Returns total HP charged.
     */
    async report(deviceId: string, segments: ActivitySegment[]): Promise<number> {
      let charged = 0;
      for (let i = 0; i < segments.length; i += MAX_BATCH) {
        const events = segments.slice(i, i + MAX_BATCH).map((s) => ({
          app_key: s.appKey,
          started_at: s.startedAt,
          ended_at: s.endedAt,
        }));
        charged += unwrap<number>(await sb.rpc('report_activity', { p_device: deviceId, p_events: events }));
      }
      return charged;
    },

    /** Tightening applies today, loosening from tomorrow. Returns the effective day. */
    async setRule(appKey: string, category: ActivityCategory): Promise<string> {
      return unwrap<string>(await sb.rpc('set_app_rule', { p_app_key: appKey, p_category: category }));
    },

    async hardMode(): Promise<HardMode> {
      const r = unwrap<{ hard_mode_today: boolean; hard_mode: boolean; applies_from: string | null }>(
        await sb.rpc('get_hard_mode'),
      );
      return { today: r.hard_mode_today, chosen: r.hard_mode, appliesFrom: r.applies_from };
    },

    /** On applies today, off from the next game day. Returns the effective day. */
    async setHardMode(on: boolean): Promise<string> {
      return unwrap<string>(await sb.rpc('set_hard_mode', { p_on: on }));
    },

    async blockingState(): Promise<BlockingState> {
      const r = unwrap<{ block: boolean; distraction_keys: string[] }>(await sb.rpc('get_blocking_state'));
      return { block: r.block, distractionKeys: r.distraction_keys };
    },
  };
}
