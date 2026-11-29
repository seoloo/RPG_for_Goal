import { useCallback, useEffect, useState } from 'react';
import { errorText, type BossStatus } from '@rpg/api';
import { api } from '@/lib/api';

export function useBosses() {
  const [bosses, setBosses] = useState<BossStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setBosses(await api.bosses.list());
      setError(null);
    } catch (e) {
      setError(errorText('보스 정보를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { bosses, error, refresh };
}
