import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { DetoxWeek } from '@rpg/api';
import { api } from '@/lib/api';
import { formatMinutes } from '@/lib/format';

/** One line in the weekly report: detoxes started that week. Hidden when there were none. */
export function DetoxWeekLine({ weeksAgo }: { weeksAgo: number }) {
  const [week, setWeek] = useState<DetoxWeek | null>(null);

  useEffect(() => {
    let cancelled = false;
    setWeek(null);
    api.detox
      .week(weeksAgo)
      .then((w) => {
        if (!cancelled) setWeek(w);
      })
      .catch(() => {
        // Optional line: the rest of the report still shows.
      });
    return () => {
      cancelled = true;
    };
  }, [weeksAgo]);

  if (!week || week.count === 0) return null;
  return (
    <Text style={styles.line}>
      📵 디지털 디톡스 {week.count}회 · {formatMinutes(week.minutes)}
      {week.hpLost > 0 ? ` · HP -${week.hpLost}` : ' · 감점 없음'}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: { fontWeight: '700' },
});
