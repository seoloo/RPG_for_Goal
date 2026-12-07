import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { addDays } from '@rpg/core';
import type { GoalPause } from '@rpg/api';
import { formatDay } from '@/lib/format';
import { SmallButton } from './SmallButton';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Quick picks: rest this many days from tomorrow. */
const SPANS = [3, 5, 7, 14] as const;
const MAX_AHEAD_DAYS = 366;

/**
 * Pausing a goal: from tomorrow, open-ended or up to a last day (then it counts
 * again on its own). On a resting goal it moves the pause's end.
 */
export function PausePanel({
  pause,
  localDay,
  busy,
  onPause,
  onCancel,
}: {
  /** the pause still open on this goal, if any */
  pause: GoalPause | null;
  localDay: string;
  busy: boolean;
  /** lastDay undefined: no last day (until resumed) */
  onPause: (lastDay: string | undefined) => void;
  onCancel: () => void;
}) {
  const tomorrow = addDays(localDay, 1);
  const running = pause !== null && pause.from <= localDay;
  // a running pause may end today at the earliest (back tomorrow); a new one rests tomorrow at least
  const earliest = running ? localDay : tomorrow;
  const [last, setLast] = useState(pause?.until ? addDays(pause.until, -1) : '');
  const valid = ISO_DAY.test(last) && last >= earliest && last <= addDays(localDay, MAX_AHEAD_DAYS);

  return (
    <View style={styles.panel}>
      {pause ? (
        <Text>
          쉬는 마지막 날을 바꿉니다. 그다음 날부터 자동으로 다시 오늘 할 일과 정산에 들어가요. 오늘 약속은 그대로예요.
        </Text>
      ) : (
        <Text>
          {formatDay(tomorrow)}부터 이 목표를 쉬게 합니다. 쉬는 동안 오늘 할 일과 정산에서 빠져 실패 벌칙도 없어요. 오늘
          약속은 그대로 정산됩니다. 마지막 날을 정하면 그다음 날 자동으로 다시 시작해요. 시험일은 그대로라 시험의
          군주는 멈추지 않아요.
        </Text>
      )}

      <Text style={styles.label}>쉬는 마지막 날</Text>
      <View style={styles.row}>
        {SPANS.map((n) => {
          const day = addDays(localDay, n);
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              onPress={() => setLast(day)}
              style={[styles.chip, last === day && styles.chipOn]}
            >
              <Text style={[styles.chipText, last === day && styles.chipTextOn]}>{formatDay(day)}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput style={styles.input} placeholder={addDays(localDay, 5)} value={last} onChangeText={setLast} />
      {valid ? (
        <Text style={styles.muted}>
          {running ? '' : `${formatDay(tomorrow)}부터 `}
          {formatDay(last)}까지 쉬고 {formatDay(addDays(last, 1))}부터 다시 시작
        </Text>
      ) : ISO_DAY.test(last) ? (
        <Text style={styles.warn}>
          {formatDay(earliest)}부터 {MAX_AHEAD_DAYS}일 안의 날짜를 고르세요.
        </Text>
      ) : null}

      <View style={styles.row}>
        <SmallButton label="이 날까지 쉬기" primary disabled={busy || !valid} onPress={() => onPause(last)} />
        {pause?.until !== null ? (
          <SmallButton label={pause ? '마지막 날 없이 쉬기' : '기간 없이 쉬기'} disabled={busy} onPress={() => onPause(undefined)} />
        ) : null}
        <SmallButton label="취소" onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8, paddingTop: 4 },
  label: { fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: '#8886' },
  chipOn: { backgroundColor: '#8a6420', borderColor: '#8a6420' },
  chipText: { fontWeight: '600', fontSize: 13 },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 10, backgroundColor: '#fff' },
  muted: { opacity: 0.65, fontSize: 13 },
  warn: { color: '#c44', fontSize: 13 },
});
