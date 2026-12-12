import { useCallback, useEffect, useState } from 'react';
import { errorText, type Conquest } from '@rpg/api';
import { api } from '@/lib/api';

/** Finished goals, newest first. */
export function useConquests() {
  const [conquests, setConquests] = useState<Conquest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setConquests(await api.records.conquests());
      setError(null);
    } catch (e) {
      setError(errorText('정복 기록을 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { conquests, error, refresh };
}
