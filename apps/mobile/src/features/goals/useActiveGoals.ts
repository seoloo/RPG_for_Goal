import { useEffect, useState } from 'react';
import { errorText, type Goal } from '@rpg/api';
import { api } from '@/lib/api';

export function useActiveGoals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.goals
      .list()
      .then((g) => {
        setGoals(g.filter((x) => x.status === 'active'));
        setError(null);
      })
      .catch((e: unknown) => setError(errorText('목표를 불러오지 못했습니다.', e)));
  }, []);

  return { goals, error };
}
