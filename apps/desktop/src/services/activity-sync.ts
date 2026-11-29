import { listen } from '@tauri-apps/api/event';
import { appKeyFromDesktop, type ActivitySegment } from '@rpg/core';
import { api } from '../lib/api';

/** Payload emitted by src-tauri/src/watcher. Title stays on this machine. */
interface ForegroundSegment {
  exe: string;
  title: string;
  startedAtMs: number;
  endedAtMs: number;
}

const FLUSH_MS = 30_000;
const MAX_BUFFER = 2_000;
const MIN_SEGMENT_MS = 3_000; // ignore alt-tab flicker

/**
 * Collects foreground segments from the Rust watcher, reduces them to app keys
 * and uploads in batches. Failed uploads stay buffered and are retried.
 */
export async function startActivitySync(deviceId: string): Promise<() => void> {
  let buffer: ActivitySegment[] = [];
  let flushing = false;

  const unlisten = await listen<ForegroundSegment>('activity://segment', ({ payload }) => {
    if (payload.endedAtMs - payload.startedAtMs < MIN_SEGMENT_MS) return;
    buffer.push({
      appKey: appKeyFromDesktop(payload.exe, payload.title),
      startedAt: new Date(payload.startedAtMs).toISOString(),
      endedAt: new Date(payload.endedAtMs).toISOString(),
    });
    if (buffer.length > MAX_BUFFER) buffer = buffer.slice(-MAX_BUFFER);
  });

  const flush = async () => {
    if (flushing || buffer.length === 0) return;
    flushing = true;
    const batch = buffer;
    buffer = [];
    try {
      await api.activity.report(deviceId, batch);
    } catch {
      buffer = batch.concat(buffer); // retry next round; server dedupes
    } finally {
      flushing = false;
    }
  };

  const timer = setInterval(() => void flush(), FLUSH_MS);
  return () => {
    clearInterval(timer);
    unlisten();
  };
}
