import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { BALANCE, bossRewardXp } from '@rpg/core';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';
import { formatDay } from '@/lib/format';

/** Summons the boss of a goal that has none yet (BossPlanEditor changes a running one). */
export function BossPlanForm({
  goalId,
  initialDeadline,
  onSaved,
}: {
  goalId: string;
  initialDeadline: string | null;
  onSaved: () => void;
}) {
  const [deadline, setDeadline] = useState(initialDeadline ?? '');
  const [hours, setHours] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const hoursNum = Number.parseInt(hours, 10);
  const validHours =
    Number.isInteger(hoursNum) && hoursNum >= BALANCE.bossMinHours && hoursNum <= BALANCE.bossMaxHours;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(deadline);

  const save = async () => {
    try {
      const from = await api.bosses.setPlan(goalId, deadline, hoursNum);
      setMessage(`저장됨. ${formatDay(from)}부터 적용됩니다.`);
      onSaved();
    } catch (e) {
      setMessage(errorText('보스 계획을 저장하지 못했습니다.', e));
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.label}>시험일 (YYYY-MM-DD)</Text>
      <TextInput style={styles.input} placeholder="2027-03-01" value={deadline} onChangeText={setDeadline} />
      <Text style={styles.label}>
        시험까지 필요한 총 공부 시간 ({BALANCE.bossMinHours}~{BALANCE.bossMaxHours}시간)
      </Text>
      <TextInput style={styles.input} placeholder="100" keyboardType="number-pad" value={hours} onChangeText={setHours} />
      {validHours ? <Text>처치 보상: XP +{bossRewardXp(hoursNum * 60).toLocaleString()} · 에픽 이상 수집품 1개</Text> : null}
      <Text style={styles.note}>
        시험일은 오늘부터 {BALANCE.bossMinDays}일 이후여야 합니다. 보스가 생긴 날부터의 공부만 피해로 들어갑니다.
      </Text>
      <Button title="보스 소환" disabled={!validHours || !validDate} onPress={() => void save()} />
      {message ? <Text>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  label: { fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 12 },
  note: { opacity: 0.7, fontSize: 13 },
});
