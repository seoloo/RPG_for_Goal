import { useCallback, useEffect, useState } from 'react';
import { errorText, type HardMode } from '@rpg/api';
import { api } from '@/lib/api';

/** Hard mode as the server sees it. Turning on applies today, turning off from the next game day. */
export function useHardMode() {
  const [mode, setMode] = useState<HardMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setMode(await api.activity.hardMode());
      setError(null);
    } catch (e) {
      setError(errorText('하드 모드 상태를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const set = useCallback(
    async (on: boolean) => {
      setBusy(true);
      try {
        await api.activity.setHardMode(on);
        await refresh();
      } catch (e) {
        setError(errorText('하드 모드를 바꾸지 못했습니다.', e));
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  return { mode, busy, error, set };
}
