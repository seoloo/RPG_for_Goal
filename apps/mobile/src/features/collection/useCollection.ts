import { useCallback, useEffect, useMemo, useState } from 'react';
import { errorText, type CollectionEntry } from '@rpg/api';
import { api } from '@/lib/api';
import { companionSlots, pickCompanions, type Companion } from './companion';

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

/** Collectibles fighting beside a character of `level` on the home raid. */
export function useCompanions(level: number): Companion[] {
  const { entries } = useCollection();
  const slots = companionSlots(level);
  return useMemo(() => pickCompanions(entries, slots), [entries, slots]);
}
