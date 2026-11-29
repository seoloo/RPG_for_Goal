import { useEffect, useState } from 'react';
import { errorText, type StatEvent } from '@rpg/api';
import { api } from '@/lib/api';

export function useStatEvents(limit = 30) {
  const [events, setEvents] = useState<StatEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.character
      .recentEvents(limit)
      .then((e) => {
        setEvents(e);
        setError(null);
      })
      .catch((e: unknown) => setError(errorText('기록을 불러오지 못했습니다.', e)));
  }, [limit]);

  return { events, error };
}
