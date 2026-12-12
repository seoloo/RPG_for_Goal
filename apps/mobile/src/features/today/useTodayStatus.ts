import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { errorText, type TodayStatus } from '@rpg/api';
import { api } from '@/lib/api';

const REFRESH_MS = 60_000;

/** Today's quota as the server sees it, refreshed every minute while the app is open. */
export function useTodayStatus() {
  const [status, setStatus] = useState<TodayStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** device time the status arrived; only used to animate between refreshes */
  const [fetchedAt, setFetchedAt] = useState(0);
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await api.reports.today();
      if (request === latestRequest.current) {
        setStatus(next);
        setFetchedAt(Date.now());
        setError(null);
      }
      return next;
    } catch (e) {
      if (request === latestRequest.current) setError(errorText('오늘 현황을 불러오지 못했습니다.', e));
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);

  return { status, fetchedAt, error, refresh };
}
