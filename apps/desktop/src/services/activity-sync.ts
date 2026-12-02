import { listen } from '@tauri-apps/api/event';
import { RESET_APP_KEY, type ActivitySegment } from '@rpg/core';
import { api } from '../lib/api';
import { hasDistractionKeys, maskAppKey } from './distraction-keys';
import { desktopAppKey } from './study-keywords';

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
    const appKey = desktopAppKey(payload.exe, payload.title);
    // A reset site counts however short the visit: the blocker hides it within a poll.
    if (appKey !== RESET_APP_KEY && payload.endedAtMs - payload.startedAtMs < MIN_SEGMENT_MS) return;
    if (payload.endedAtMs <= payload.startedAtMs) return;
    buffer.push({
      appKey,
      startedAt: new Date(payload.startedAtMs).toISOString(),
      endedAt: new Date(payload.endedAtMs).toISOString(),
    });
    if (buffer.length > MAX_BUFFER) buffer = buffer.slice(-MAX_BUFFER);
  });

  const flush = async () => {
    // Wait for the distraction list: without it every app would be masked.
    if (flushing || buffer.length === 0 || !hasDistractionKeys()) return;
    flushing = true;
    const batch = buffer;
    buffer = [];
    try {
      // Only distraction apps leave this PC by name; everything else is `<platform>:other`.
      await api.activity.report(
        deviceId,
        batch.map((s) => ({ ...s, appKey: maskAppKey(s.appKey) })),
      );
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
