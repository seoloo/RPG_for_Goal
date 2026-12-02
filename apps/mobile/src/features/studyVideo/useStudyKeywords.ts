import { useCallback, useEffect, useState } from 'react';
import { errorText, type StudyKeywords } from '@rpg/api';
import { api } from '@/lib/api';

/** The player's study keywords. Adding applies from tomorrow, removing at once (the server decides). */
export function useStudyKeywords() {
  const [data, setData] = useState<StudyKeywords | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await api.activity.studyKeywords());
      setError(null);
    } catch (e) {
      setError(errorText('공부 키워드를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = useCallback(
    async (work: () => Promise<unknown>, failText: string) => {
      setBusy(true);
      try {
        await work();
        await refresh();
        return true;
      } catch (e) {
        setError(errorText(failText, e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const add = useCallback(
    (keyword: string) => run(() => api.activity.addStudyKeyword(keyword), '키워드를 추가하지 못했습니다.'),
    [run],
  );
  const remove = useCallback(
    (keyword: string) => run(() => api.activity.removeStudyKeyword(keyword), '키워드를 지우지 못했습니다.'),
    [run],
  );

  return { data, busy, error, add, remove };
}
