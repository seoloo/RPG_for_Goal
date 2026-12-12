import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { errorText, type Achievement } from '@rpg/api';
import { api } from '@/lib/api';

/** The badge board for the achievement book (checking also awards what is due). */
export function useAchievements() {
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setAchievements(await api.records.achievements());
      setError(null);
    } catch (e) {
      setError(errorText('업적을 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { achievements, error, refresh };
}

/**
 * Badges earned since the last check, queued for the home screen's
 * celebration. Checks when the screen gains focus, when the XP total changes
 * (a settlement, a boss) and when a study session's result comes in.
 * Failures stay silent: the book shows the same badges anyway.
 */
export function useNewAchievements(xpTotal: number | null, studyEnded: boolean) {
  const [queue, setQueue] = useState<Achievement[]>([]);
  const checking = useRef(false);

  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      const fresh = (await api.records.achievements()).filter((a) => a.isNew);
      if (fresh.length > 0) setQueue((q) => [...q, ...fresh.filter((a) => !q.some((x) => x.id === a.id))]);
    } catch {
      // the achievement book retries and shows any error
    } finally {
      checking.current = false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void check();
    }, [check]),
  );
  useEffect(() => {
    if (xpTotal !== null || studyEnded) void check();
  }, [xpTotal, studyEnded, check]);

  const dismiss = useCallback(() => setQueue([]), []);
  return { earned: queue, dismiss };
}
