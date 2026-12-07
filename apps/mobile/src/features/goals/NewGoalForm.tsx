import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { commitmentXp, settleGoalDay } from '@rpg/core';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';
import { formatDay, formatMinutes } from '@/lib/format';
import { TargetPicker } from './TargetPicker';

/** A new goal's first promise applies today (the server decides), so the form says how much of today is left. */
export function NewGoalForm({
  localDay,
  minutesLeftInDay,
  onCreated,
}: {
  localDay: string;
  minutesLeftInDay: number;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(60);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const failHp = settleGoalDay({ targetMinutes: target, studiedMinutes: 0, streak: 0 }).hpDelta;
  const tight = target > minutesLeftInDay;

  const save = async () => {
    setBusy(true);
    try {
      const goal = await api.goals.create({ title: title.trim(), kind: 'certification' });
      const from = await api.goals.setDailyTarget(goal.id, target);
      setMessage(`추가됨. ${from === localDay ? '오늘' : formatDay(from)}부터 하루 ${formatMinutes(target)}입니다.`);
      setTitle('');
      onCreated();
    } catch (e) {
      setMessage(errorText('목표를 저장하지 못했습니다.', e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <TextInput style={styles.input} placeholder="예: 토익스피킹" value={title} onChangeText={setTitle} />
      <Text style={styles.label}>하루 목표</Text>
      <TargetPicker value={target} onChange={setTarget} />
      <Text>
        이 목표만 있을 때 성공 +{commitmentXp(target, 0)} XP · 실패 {failHp} HP
      </Text>
      <Text style={[styles.note, tight && styles.warn]}>
        새 목표는 오늘부터 바로 정산됩니다. 오늘 남은 시간 {formatMinutes(minutesLeftInDay)}
        {tight ? ' — 오늘 안에 채울 수 없어요. 내일 아침에 추가하는 걸 권해요.' : ''}
      </Text>
      <Button title="목표 추가" disabled={!title.trim() || busy} onPress={() => void save()} />
      {message ? <Text>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 12, backgroundColor: '#fff' },
  label: { fontWeight: '600' },
  note: { opacity: 0.7, fontSize: 13 },
  warn: { color: '#c44', opacity: 1, fontWeight: '600' },
});
