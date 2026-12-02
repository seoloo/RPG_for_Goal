import { useCallback, useEffect, useState } from 'react';
import { errorText, type Commitment, type Goal } from '@rpg/api';
import { api } from '@/lib/api';

export interface GoalBook {
  goals: Goal[];
  commitments: Commitment[];
  /** The server's current game day (ISO date). */
  localDay: string;
  minutesLeftInDay: number;
}

/** Everything the goal screen needs, read together so the day and the goals agree. */
export function useGoalBook() {
  const [book, setBook] = useState<GoalBook | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [goals, commitments, today] = await Promise.all([
        api.goals.list(),
        api.goals.commitments(),
        api.reports.today(),
      ]);
      setBook({ goals, commitments, localDay: today.localDay, minutesLeftInDay: today.minutesLeftInDay });
      setError(null);
    } catch (e) {
      setError(errorText('목표를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { book, error, refresh };
}
