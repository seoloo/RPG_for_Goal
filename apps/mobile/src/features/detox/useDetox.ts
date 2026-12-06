import { useCallback, useEffect, useState } from 'react';
import { errorCode, errorText, type Detox } from '@rpg/api';
import { api } from '@/lib/api';

const REFRESH_MS = 60_000;
const TICK_MS = 15_000;

function failText(what: string, e: unknown): string {
  const code = errorCode(e);
  if (code === '55000') return '이미 디톡스가 진행 중이거나 끝났습니다. 화면을 새로 불러왔어요.';
  if (code === '22023') return '디톡스는 합쳐서 최대 24시간까지만 걸 수 있어요.';
  return errorText(what, e);
}

/**
 * The running digital detox as the server sees it, and a clock for the
 * countdown. There is no way to end it: only start and extend.
 */
export function useDetox() {
  const [detox, setDetox] = useState<Detox | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      setDetox(await api.detox.current());
      setLoaded(true);
      setError(null);
    } catch (e) {
      setError(errorText('디톡스 상태를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const poll = setInterval(() => void refresh(), REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [refresh]);

  // Over by the local clock: ask the server instead of waiting for the next poll.
  const over = detox !== null && new Date(detox.endsAt).getTime() <= now;
  useEffect(() => {
    if (over) void refresh();
  }, [over, refresh]);

  const run = useCallback(
    async (what: string, action: () => Promise<Detox>) => {
      setBusy(true);
      try {
        setDetox(await action());
        setError(null);
      } catch (e) {
        setError(failText(what, e));
        await refresh();
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  return {
    detox: over ? null : detox,
    loaded,
    busy,
    error,
    now,
    start: (minutes: number) => run('디톡스를 시작하지 못했습니다.', () => api.detox.start(minutes)),
    extend: (minutes: number) => run('디톡스를 연장하지 못했습니다.', () => api.detox.extend(minutes)),
  };
}

export type DetoxState = ReturnType<typeof useDetox>;
