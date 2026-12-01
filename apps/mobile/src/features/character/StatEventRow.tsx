import { StyleSheet, Text, View } from 'react-native';
import type { StatEvent } from '@rpg/api';
import { eventLabel } from './eventLabels';
import { eventReason } from './eventReason';

const fmt = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function StatEventRow({ event }: { event: StatEvent }) {
  const why = eventReason(event);
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <Text style={styles.label}>{eventLabel(event.reason)}</Text>
        {why ? <Text style={styles.why}>{why}</Text> : null}
        <Text style={styles.time}>{fmt.format(new Date(event.occurredAt))}</Text>
      </View>
      <View style={styles.right}>
        {event.xpDelta !== 0 ? (
          <Text style={[styles.delta, { color: event.xpDelta > 0 ? '#3b82f6' : '#b45309' }]}>
            XP {event.xpDelta > 0 ? '+' : ''}
            {event.xpDelta}
          </Text>
        ) : null}
        {event.hpDelta !== 0 ? (
          <Text style={[styles.delta, { color: event.hpDelta > 0 ? '#16a34a' : '#e5484d' }]}>
            HP {event.hpDelta > 0 ? '+' : ''}
            {event.hpDelta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#8886',
  },
  left: { gap: 2, flex: 1, paddingRight: 8 },
  why: { fontSize: 13, opacity: 0.85 },
  right: { alignItems: 'flex-end', gap: 2 },
  label: { fontWeight: '600' },
  time: { fontSize: 12, opacity: 0.6 },
  delta: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
