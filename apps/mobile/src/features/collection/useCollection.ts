import { useCallback, useEffect, useState } from 'react';
import { errorText, type CollectionEntry } from '@rpg/api';
import { api } from '@/lib/api';

export function useCollection() {
  const [entries, setEntries] = useState<CollectionEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setEntries(await api.collection.list());
      setError(null);
    } catch (e) {
      setError(errorText('도감을 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const owned = entries?.filter((e) => e.count > 0).length ?? 0;
  return { entries, owned, total: entries?.length ?? 0, error, refresh };
}
