import { useEffect, useState } from 'react';
import { errorText, type WeeklyReport } from '@rpg/api';
import { api } from '@/lib/api';

export const MAX_WEEKS_AGO = 12;

export function useWeeklyReport() {
  const [weeksAgo, setWeeksAgo] = useState(0);
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReport(null);
    api.reports
      .weekly(weeksAgo)
      .then((r) => {
        if (cancelled) return;
        setReport(r);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorText('주간 리포트를 불러오지 못했습니다.', e));
      });
    return () => {
      cancelled = true;
    };
  }, [weeksAgo]);

  return {
    weeksAgo,
    report,
    error,
    older: () => setWeeksAgo((w) => Math.min(MAX_WEEKS_AGO, w + 1)),
    newer: () => setWeeksAgo((w) => Math.max(0, w - 1)),
  };
}
