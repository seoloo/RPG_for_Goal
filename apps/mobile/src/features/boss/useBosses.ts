import { useCallback, useEffect, useRef, useState } from 'react';
import { errorText, type BossStatus } from '@rpg/api';
import { api } from '@/lib/api';

/** `pollMs` keeps the damage fresh while a study session is running. */
export function useBosses(pollMs?: number) {
  const [bosses, setBosses] = useState<BossStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** device time the list arrived; only used to animate between refreshes */
  const [fetchedAt, setFetchedAt] = useState(0);
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await api.bosses.list();
      if (request === latestRequest.current) {
        setBosses(next);
        setFetchedAt(Date.now());
        setError(null);
      }
      return next;
    } catch (e) {
      if (request === latestRequest.current) setError(errorText('보스 정보를 불러오지 못했습니다.', e));
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!pollMs) return;
    const timer = setInterval(() => void refresh(), pollMs);
    return () => clearInterval(timer);
  }, [pollMs, refresh]);

  return { bosses, fetchedAt, error, refresh };
}
