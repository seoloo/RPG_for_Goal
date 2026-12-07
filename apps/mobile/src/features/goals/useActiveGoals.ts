import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { errorText, goalOpenOn, goalPausedOn, type Goal } from '@rpg/api';
import { api } from '@/lib/api';

/**
 * Goals that can be worked on. With `day` (the server's game day) a goal closed
 * today is still included: it is settled today, so it can still be studied; a
 * goal resting (paused) that day is left out. Without it, only goals that are
 * not closed.
 */
export function useActiveGoals(day?: string) {
  const [all, setAll] = useState<Goal[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setAll(await api.goals.list());
      setError(null);
    } catch (e) {
      setError(errorText('목표를 불러오지 못했습니다.', e));
    }
  }, []);

  // Reloaded whenever the screen comes back into view, e.g. after the goal screen.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const goals = all.filter((g) => (day ? goalOpenOn(g, day) && !goalPausedOn(g, day) : g.status === 'active'));
  /** open goals resting (paused) that day; only with `day` */
  const resting = day ? all.filter((g) => goalOpenOn(g, day) && goalPausedOn(g, day)) : [];
  return { goals, resting, error, refresh };
}
