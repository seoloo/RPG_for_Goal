import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BALANCE } from '@rpg/core';
import { formatDay } from '@/lib/format';
import { useHardMode } from './useHardMode';

const RULE =
  `공부 세션 밖이라도 오늘 할당량을 다 채우기 전에는 딴짓 앱이 분당 ${BALANCE.distractionDamagePerMinuteBeforeQuota} HP를 깎고, ` +
  'PC에서는 딴짓 창이 차단됩니다. 할당량을 다 채우면 자유 시간입니다.';

/**
 * Hard mode switch. On is stricter, so it applies at once; off is a relief, so
 * it waits for the next game day and today stays hard (no escape mid-day).
 */
export function HardModeToggle() {
  const { mode, busy, error, set } = useHardMode();
  const [confirming, setConfirming] = useState(false);

  if (!mode) {
    return error ? (
      <View style={styles.card}>
        <Text style={styles.title}>하드 모드</Text>
        <Text style={styles.error}>{error}</Text>
      </View>
    ) : null;
  }

  const offTomorrow = mode.today && !mode.chosen;
  const status = !mode.today
    ? '꺼짐 · 딴짓은 공부 세션 중에만 감점·차단됩니다.'
    : offTomorrow
      ? `오늘은 켜져 있고 ${mode.appliesFrom ? formatDay(mode.appliesFrom) : '내일'}부터 꺼집니다.`
      : '켜짐';

  return (
    <View style={[styles.card, mode.today ? styles.cardOn : null]}>
      <Text style={styles.title}>하드 모드 {mode.today ? '🔥' : ''}</Text>
      <Text style={styles.muted}>{RULE}</Text>
      <Text style={styles.status}>{status}</Text>

      {!mode.today && !confirming ? (
        <Button label="하드 모드 켜기" onPress={() => setConfirming(true)} disabled={busy} />
      ) : null}
      {!mode.today && confirming ? (
        <View style={styles.confirm}>
          <Text style={styles.warn}>지금 바로 켜지고, 끄더라도 내일부터 꺼집니다. 오늘은 되돌릴 수 없어요.</Text>
          <View style={styles.row}>
            <Button
              label="오늘부터 켜기"
              danger
              disabled={busy}
              onPress={() => void set(true).then(() => setConfirming(false))}
            />
            <Button label="취소" onPress={() => setConfirming(false)} />
          </View>
        </View>
      ) : null}
      {mode.today && mode.chosen ? (
        <Button label="내일부터 끄기" onPress={() => void set(false)} disabled={busy} />
      ) : null}
      {offTomorrow ? <Button label="계속 켜 두기" onPress={() => void set(true)} disabled={busy} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Button({
  label,
  onPress,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, danger ? styles.buttonDanger : null, disabled ? styles.busy : null]}
    >
      <Text style={[styles.buttonText, danger ? styles.buttonTextOn : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 8 },
  cardOn: { borderColor: '#e5484d', borderWidth: 2 },
  title: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.7 },
  status: { fontWeight: '700' },
  confirm: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  warn: { color: '#c44', fontWeight: '600' },
  button: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#8888',
  },
  buttonDanger: { backgroundColor: '#c44', borderColor: '#c44' },
  buttonText: { fontWeight: '700' },
  buttonTextOn: { color: '#fff' },
  busy: { opacity: 0.5 },
  error: { color: '#d33' },
});
