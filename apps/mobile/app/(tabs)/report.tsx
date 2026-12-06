import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DetoxWeekLine } from '@/features/detox/DetoxWeekLine';
import { WeeklyChart } from '@/features/report/WeeklyChart';
import { WeeklySummary } from '@/features/report/WeeklySummary';
import { MAX_WEEKS_AGO, useWeeklyReport } from '@/features/report/useWeeklyReport';
import { formatDay } from '@/lib/format';

export default function ReportScreen() {
  const { weeksAgo, report, error, older, newer } = useWeeklyReport();

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <View style={styles.nav}>
        <Button title="◀ 이전 주" onPress={older} disabled={weeksAgo >= MAX_WEEKS_AGO} />
        <Text style={styles.range}>
          {report ? `${formatDay(report.weekStart)} ~ ${formatDay(report.weekEnd)}` : weeksAgo === 0 ? '이번 주' : ''}
        </Text>
        <Button title="다음 주 ▶" onPress={newer} disabled={weeksAgo === 0} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {report ? (
        <>
          <WeeklyChart days={report.days} />
          <WeeklySummary report={report} />
          <DetoxWeekLine weeksAgo={weeksAgo} />
        </>
      ) : error ? null : (
        <Text>불러오는 중...</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 16 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  range: { fontWeight: '700' },
  error: { color: '#d33' },
});
