import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrap } from '../errors';

/** Study time is measured by the server from heartbeats; the client only signals. */
export function createSessionRepository(sb: SupabaseClient) {
  return {
    async start(goalId: string, deviceId: string): Promise<string> {
      return unwrap<string>(await sb.rpc('start_session', { p_goal: goalId, p_device: deviceId }));
    },

    /** Returns credited seconds so far. */
    async heartbeat(sessionId: string): Promise<number> {
      return unwrap<number>(await sb.rpc('session_heartbeat', { p_session: sessionId }));
    },

    async end(sessionId: string): Promise<number> {
      return unwrap<number>(await sb.rpc('end_session', { p_session: sessionId }));
    },

    async active(): Promise<{ id: string; goalId: string; deviceId: string; creditedSeconds: number } | null> {
      const row = unwrap<{ id: string; goal_id: string; device_id: string; credited_seconds: number } | null>(
        await sb
          .from('study_sessions')
          .select('id, goal_id, device_id, credited_seconds')
          .eq('status', 'active')
          .maybeSingle(),
      );
      return row
        ? { id: row.id, goalId: row.goal_id, deviceId: row.device_id, creditedSeconds: row.credited_seconds }
        : null;
    },
  };
}
