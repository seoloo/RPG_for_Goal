import { useRef, useState } from 'react';
import { useBosses } from '@/features/boss/useBosses';
import { useTodayStatus } from '@/features/today/useTodayStatus';
import { readKey, writeKey } from '@/platform/kv';
import { pendingRaidCheckpoint, studyBattleResult, type StudyBattleResult } from './studyBattleResult';
import { useStudySession } from './useStudySession';

const CHECKPOINT_KEY = 'rpg.study-raid-checkpoint';
const LIVE_REFRESH_MS = 60_000;

/** Coordinates the study session and the server snapshots used by its result screen. */
export function useStudyBattle(refreshCharacter: () => Promise<void>) {
  const session = useStudySession();
  const today = useTodayStatus();
  const bosses = useBosses(session.sessionId ? LIVE_REFRESH_MS : undefined);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<StudyBattleResult | null>(null);
  const busy = useRef(false);
  const checkpoint = useRef<string | null>(null);

  async function start(goalId: string) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const list = await bosses.refresh();
      const id = await session.start(goalId);
      if (!id) return;
      void today.refresh();
      checkpoint.current = pendingRaidCheckpoint(id, list?.find((boss) => boss.goalId === goalId));
      if (checkpoint.current) {
        // Keep the pre-session snapshot through an app reload. Its session ID scopes the comparison.
        try {
          await writeKey(CHECKPOINT_KEY, checkpoint.current);
        } catch {
          // The in-memory snapshot still works when device storage is unavailable.
        }
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function end(goalTitle: string | null) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const completed = await session.end();
      if (!completed) return;
      void refreshCharacter();
      const [day, list, pendingCheckpoint] = await Promise.all([
        today.refresh(),
        bosses.refresh(),
        Promise.resolve().then(() => checkpoint.current ?? readKey(CHECKPOINT_KEY)).catch(() => null),
      ]);
      setResult(studyBattleResult(completed, day, list, pendingCheckpoint, goalTitle));
      checkpoint.current = null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { session, today, bosses, start, end, pending, result, dismiss: () => setResult(null) };
}
