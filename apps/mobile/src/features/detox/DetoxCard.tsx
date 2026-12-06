import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BALANCE } from '@rpg/core';
import { C, F, outlined, titled } from '@/features/theme/theme';
import { GameButton } from '@/features/theme/GameButton';
import { formatMinutes } from '@/lib/format';
import type { DetoxState } from './useDetox';

const STEP = BALANCE.detoxStepMinutes;
const MAX = BALANCE.detoxMaxMinutes;
const DEFAULT_MINUTES = 120;
const EXTEND_OPTIONS = [30, 60, 120];

const RULE =
  `목표와 상관없이 정한 시간 동안 딴짓 앱을 끊습니다. 그동안 딴짓 앱은 1분에 -${BALANCE.detoxDamagePerMinute} HP ` +
  '(할당량을 채운 자유 시간에도), PC에서는 딴짓 창이 차단되고 공부 영상도 일반 유튜브로 봅니다. 보상은 없습니다.';

const timeFmt = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit' });

/**
 * Digital detox pledge. Starting and extending are stricter, so they apply at
 * once; there is no end or shorten button on purpose (no exceptions).
 */
export function DetoxCard({ state }: { state: DetoxState }) {
  const { detox, loaded, busy, error, now, start, extend } = state;
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES);
  const [confirming, setConfirming] = useState<number | null>(null);

  if (!loaded) return error ? <Text style={styles.error}>{error}</Text> : null;

  if (detox) {
    const startedAt = new Date(detox.startedAt).getTime();
    const endsAt = new Date(detox.endsAt).getTime();
    const left = Math.max(1, Math.ceil((endsAt - now) / 60000));
    const room = MAX - Math.round((endsAt - startedAt) / 60000);
    const options = EXTEND_OPTIONS.filter((m) => m <= room);
    return (
      <View style={[styles.card, styles.cardOn]}>
        <Text style={styles.title}>📵 디지털 디톡스 중</Text>
        <Text style={styles.big}>{formatMinutes(left)} 남음</Text>
        <Text style={styles.muted}>
          {timeFmt.format(new Date(endsAt))}에 끝나요 · 중간에 끌 수 없어요
          {detox.hpLost > 0 ? ` · 이번 디톡스에서 HP -${detox.hpLost}` : ''}
        </Text>
        {confirming === null ? (
          options.length > 0 ? (
            <View style={styles.row}>
              {options.map((m) => (
                <GameButton key={m} label={`+${formatMinutes(m)}`} tone="blue" disabled={busy} onPress={() => setConfirming(m)} />
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>최대 {formatMinutes(MAX)}까지 걸려 있어요.</Text>
          )
        ) : (
          <Confirm
            text={`${formatMinutes(confirming)} 늘립니다. 늘린 시간도 줄일 수 없어요.`}
            label={`${formatMinutes(confirming)} 연장`}
            busy={busy}
            onYes={() => void extend(confirming).then(() => setConfirming(null))}
            onNo={() => setConfirming(null)}
          />
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>📵 디지털 디톡스</Text>
      <Text style={styles.muted}>{RULE}</Text>
      {confirming === null ? (
        <>
          <View style={styles.row}>
            <GameButton label="−" style={styles.step} disabled={minutes <= STEP} onPress={() => setMinutes((m) => Math.max(STEP, m - STEP))} />
            <Text style={styles.amount}>{formatMinutes(minutes)}</Text>
            <GameButton label="+" style={styles.step} disabled={minutes >= MAX} onPress={() => setMinutes((m) => Math.min(MAX, m + STEP))} />
            <GameButton label="서약" sub="디톡스 시작" tone="blue" style={styles.pledge} disabled={busy} onPress={() => setConfirming(minutes)} />
          </View>
        </>
      ) : (
        <Confirm
          text={`지금부터 ${formatMinutes(confirming)} 동안입니다. 시작하면 끄거나 줄일 수 없어요.`}
          label={`${formatMinutes(confirming)} 시작`}
          busy={busy}
          onYes={() => void start(confirming).then(() => setConfirming(null))}
          onNo={() => setConfirming(null)}
        />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Confirm(props: { text: string; label: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <View style={styles.confirm}>
      <Text style={styles.warn}>{props.text}</Text>
      <View style={styles.row}>
        <GameButton label={props.label} tone="red" disabled={props.busy} onPress={props.onYes} />
        <GameButton label="취소" onPress={props.onNo} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.plate2, gap: 8 },
  cardOn: { borderColor: C.blue, borderWidth: 2 },
  title: { ...titled(15) },
  big: { ...outlined(22, '900'), fontVariant: ['tabular-nums'] },
  muted: { color: C.mute, fontFamily: F.body, fontSize: 11.5, lineHeight: 17 },
  amount: { ...outlined(16), minWidth: 84, textAlign: 'center', fontVariant: ['tabular-nums'] },
  step: { width: 44, paddingHorizontal: 0 },
  pledge: { marginLeft: 'auto', width: 84 },
  confirm: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  warn: { color: '#e48a86', fontFamily: F.body, fontWeight: '700' },
  error: { color: '#e48a86', fontFamily: F.body },
});
