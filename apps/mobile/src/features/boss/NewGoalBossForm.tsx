import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { BALANCE, bossRewardXp, commitmentXp, settleGoalDay } from '@rpg/core';
import { errorText } from '@rpg/api';
import { TargetPicker } from '@/features/goals/TargetPicker';
import { api } from '@/lib/api';
import { formatDay, formatMinutes } from '@/lib/format';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" plus n calendar days. */
function addDays(isoDay: string, n: number): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  if (!y || !m || !d) return isoDay;
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * A new goal with its own exam boss in one go: the goal (its daily promise
 * starts today, as on the goal screen) and then the boss plan. If the boss
 * step fails the goal still exists and shows up under "보스 소환" to retry.
 */
export function NewGoalBossForm({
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
  const [deadline, setDeadline] = useState('');
  const [hours, setHours] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const hoursNum = Number.parseInt(hours, 10);
  const validHours =
    Number.isInteger(hoursNum) && hoursNum >= BALANCE.bossMinHours && hoursNum <= BALANCE.bossMaxHours;
  const earliest = addDays(localDay, BALANCE.bossMinDays);
  const validDate = ISO_DAY.test(deadline) && deadline >= earliest;
  const failHp = settleGoalDay({ targetMinutes: target, studiedMinutes: 0, streak: 0 }).hpDelta;
  const tight = target > minutesLeftInDay;
  const ready = title.trim().length > 0 && validHours && validDate && !busy;

  const save = async () => {
    setBusy(true);
    let created = false;
    try {
      const goal = await api.goals.create({ title: title.trim(), kind: 'certification', targetDate: deadline });
      created = true;
      await api.goals.setDailyTarget(goal.id, target);
      await api.bosses.setPlan(goal.id, deadline, hoursNum);
      setMessage(`'${goal.title}' 보스가 소환됐어요. 홈에서 이 목표를 골라 공격하세요.`);
      setTitle('');
      setDeadline('');
      setHours('');
    } catch (e) {
      setMessage(
        created
          ? errorText('목표는 추가됐지만 보스를 소환하지 못했습니다. 위 "보스 소환"에서 다시 해 주세요.', e)
          : errorText('목표를 추가하지 못했습니다.', e),
      );
    } finally {
      setBusy(false);
      if (created) onCreated();
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.label}>목표 이름</Text>
      <TextInput style={styles.input} placeholder="예: 정보처리기사" value={title} onChangeText={setTitle} />

      <Text style={styles.label}>하루 목표</Text>
      <TargetPicker value={target} onChange={setTarget} />
      <Text>
        이 목표만 있을 때 매일 성공 +{commitmentXp(target, 0)} XP · 실패 {failHp} HP
      </Text>
      <Text style={[styles.note, tight && styles.warn]}>
        새 목표는 오늘부터 바로 정산됩니다. 오늘 남은 시간 {formatMinutes(minutesLeftInDay)}
        {tight ? ' — 오늘 안에 채울 수 없어요. 내일 아침에 추가하는 걸 권해요.' : ''}
      </Text>

      <Text style={styles.label}>시험일 (YYYY-MM-DD, {formatDay(earliest)} 이후)</Text>
      <TextInput style={styles.input} placeholder={earliest} value={deadline} onChangeText={setDeadline} />
      {ISO_DAY.test(deadline) && !validDate ? (
        <Text style={styles.warn}>시험일은 오늘부터 {BALANCE.bossMinDays}일 이후여야 합니다.</Text>
      ) : null}

      <Text style={styles.label}>
        시험까지 필요한 총 공부 시간 ({BALANCE.bossMinHours}~{BALANCE.bossMaxHours}시간)
      </Text>
      <TextInput style={styles.input} placeholder="100" keyboardType="number-pad" value={hours} onChangeText={setHours} />
      {validHours ? (
        <Text>처치 보상: XP +{bossRewardXp(hoursNum * 60).toLocaleString()} · 에픽 이상 수집품 1개</Text>
      ) : null}

      <Text style={styles.note}>추가한 목표는 되돌릴 수 없고, 끝내려면 목표 관리에서 "목표 끝내기"를 해야 합니다.</Text>
      <Button title="목표 추가 · 보스 소환" disabled={!ready} onPress={() => void save()} />
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  label: { fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 12, backgroundColor: '#fff' },
  note: { opacity: 0.7, fontSize: 13 },
  warn: { color: '#c44', fontWeight: '600' },
  message: { fontWeight: '600' },
});
