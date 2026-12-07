import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrap } from '../errors';

/** A running reading: goal-free time that pays XP per full block (see BALANCE.reading*). */
export interface Reading {
  id: string;
  startedAt: string;
  creditedSeconds: number;
}

export interface ReadingStatus {
  /** null when not reading */
  session: Reading | null;
  /** blocks paid today (up to BALANCE.readingDailyBlockCap) */
  todayBlocks: number;
  /** reading credited today over all readings */
  todaySeconds: number;
}

interface ReadingRow {
  session: { id: string; started_at: string; credited_seconds: number } | null;
  today_blocks: number;
  today_seconds: number;
}

const toStatus = (r: ReadingRow): ReadingStatus => ({
  session: r.session
    ? { id: r.session.id, startedAt: r.session.started_at, creditedSeconds: r.session.credited_seconds }
    : null,
  todayBlocks: r.today_blocks,
  todaySeconds: r.today_seconds,
});

/** Reading time is measured by the server from heartbeats, like study time. */
export function createReadingRepository(sb: SupabaseClient) {
  return {
    async status(): Promise<ReadingStatus> {
      return toStatus(unwrap<ReadingRow>(await sb.rpc('get_reading')));
    },

    /** Fails with code 55000 while studying or already reading. */
    async start(deviceId: string): Promise<ReadingStatus> {
      return toStatus(unwrap<ReadingRow>(await sb.rpc('start_reading', { p_device: deviceId })));
    },

    /** Credits the time since the last beat and pays finished blocks. P0002 once it has ended. */
    async heartbeat(readingId: string): Promise<ReadingStatus> {
      return toStatus(unwrap<ReadingRow>(await sb.rpc('reading_heartbeat', { p_session: readingId })));
    },

    async end(readingId: string): Promise<ReadingStatus> {
      return toStatus(unwrap<ReadingRow>(await sb.rpc('end_reading', { p_session: readingId })));
    },
  };
}
