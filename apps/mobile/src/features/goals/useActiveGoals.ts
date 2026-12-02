import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { errorText, goalOpenOn, type Goal } from '@rpg/api';
import { api } from '@/lib/api';

/**
 * Goals that can be worked on. With `day` (the server's game day) a goal closed
 * today is still included: it is settled today, so it can still be studied.
 * Without it, only goals that are not closed.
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

  const goals = all.filter((g) => (day ? goalOpenOn(g, day) : g.status === 'active'));
  return { goals, error, refresh };
}
