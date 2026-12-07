import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BALANCE, bossRewardXp, commitmentXp, settleGoalDay } from '@rpg/core';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';
import { formatDay, formatMinutes } from '@/lib/format';
import { TargetPicker } from './TargetPicker';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const TITLE_MAX = 80;

/** "YYYY-MM-DD" plus n calendar days. */
function addDays(isoDay: string, n: number): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  if (!y || !m || !d) return isoDay;
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * The one place to add a goal: a name and a daily promise (it counts from
 * today, the server decides), and, when there is an exam date, the exam boss
 * in the same step. If the boss step fails the goal still exists and its card
 * offers "보스 소환" to retry.
 */
export function NewGoalForm({
  localDay,
  minutesLeftInDay,
  onCreated,
  onCancel,
}: {
  localDay: string;
  minutesLeftInDay: number;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(60);
  const [exam, setExam] = useState(true);
  const [deadline, setDeadline] = useState('');
  const [hours, setHours] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const name = title.trim();
  const hoursNum = Number.parseInt(hours, 10);
  const validHours =
    Number.isInteger(hoursNum) && hoursNum >= BALANCE.bossMinHours && hoursNum <= BALANCE.bossMaxHours;
  const earliest = addDays(localDay, BALANCE.bossMinDays);
  const validDate = ISO_DAY.test(deadline) && deadline >= earliest;
  const failHp = settleGoalDay({ targetMinutes: target, studiedMinutes: 0, streak: 0, maxHp: BALANCE.baseMaxHp }).hpDelta;
  const tight = target > minutesLeftInDay;
  const ready = name.length > 0 && name.length <= TITLE_MAX && (!exam || (validHours && validDate)) && !busy;

  const save = async () => {
    setBusy(true);
    let created = false;
    try {
      const goal = await api.goals.create({ title: name, kind: 'certification', ...(exam ? { targetDate: deadline } : {}) });
      created = true;
      await api.goals.setDailyTarget(goal.id, target);
      if (exam) await api.bosses.setPlan(goal.id, deadline, hoursNum);
      setMessage(
        exam
          ? `'${goal.title}' 추가 · 시험의 군주 소환 완료. 홈에서 공부를 시작하세요.`
          : `'${goal.title}' 추가 완료. 오늘부터 하루 ${formatMinutes(target)}입니다.`,
      );
      setTitle('');
      setDeadline('');
      setHours('');
    } catch (e) {
      setMessage(
        created
          ? errorText('목표는 추가됐지만 보스를 소환하지 못했습니다. 목표 카드의 "보스 소환"에서 다시 해 주세요.', e)
          : errorText('목표를 추가하지 못했습니다.', e),
      );
    } finally {
      setBusy(false);
      if (created) onCreated();
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.step}>1. 무엇을 공부하나요?</Text>
      <TextInput
        style={styles.input}
        placeholder="예: 정보처리기사"
        value={title}
        onChangeText={setTitle}
        maxLength={TITLE_MAX}
      />

      <Text style={styles.step}>2. 하루에 얼마나?</Text>
      <TargetPicker value={target} onChange={setTarget} />
      <Text style={styles.note}>
        매일 채우면 +{commitmentXp(target, 0)} XP, 못 채우면 {failHp} HP (이 목표만 있을 때)
      </Text>
      <Text style={[styles.note, tight && styles.warn]}>
        오늘부터 바로 정산됩니다 · 오늘 남은 시간 {formatMinutes(minutesLeftInDay)}
        {tight ? ' — 오늘 안에 못 채워요. 내일 아침에 추가하세요.' : ''}
      </Text>

      <Text style={styles.step}>3. 시험일이 있나요?</Text>
      <View style={styles.choice}>
        <Choice label="있어요 · 보스 소환" on={exam} onPress={() => setExam(true)} />
        <Choice label="없어요" on={!exam} onPress={() => setExam(false)} />
      </View>
      {exam ? (
        <View style={styles.exam}>
          <Text style={styles.label}>시험일 (YYYY-MM-DD, {formatDay(earliest)} 이후)</Text>
          <TextInput style={styles.input} placeholder={earliest} value={deadline} onChangeText={setDeadline} />
          {ISO_DAY.test(deadline) && !validDate ? (
            <Text style={styles.warn}>시험일은 오늘부터 {BALANCE.bossMinDays}일 이후여야 합니다.</Text>
          ) : null}
          <Text style={styles.label}>
            시험까지 필요한 총 공부 시간 ({BALANCE.bossMinHours}~{BALANCE.bossMaxHours}시간)
          </Text>
          <TextInput
            style={styles.input}
            placeholder="100"
            keyboardType="number-pad"
            value={hours}
            onChangeText={setHours}
          />
          <Text style={styles.note}>
            남은 공부 시간이 시험의 군주 HP가 됩니다.
            {validHours ? ` 처치 보상: XP +${bossRewardXp(hoursNum * 60).toLocaleString()} · 에픽 이상 수집품` : ''}
          </Text>
        </View>
      ) : null}

      <Text style={styles.note}>추가한 목표는 지울 수 없어요. 그만두려면 목표 카드에서 "목표 끝내기"를 하세요.</Text>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={!ready}
          onPress={() => void save()}
          style={[styles.button, styles.primary, !ready && styles.disabled]}
        >
          <Text style={[styles.buttonText, styles.onPrimary]}>{exam ? '목표 추가 · 보스 소환' : '목표 추가'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.button}>
          <Text style={styles.buttonText}>닫기</Text>
        </Pressable>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
    >
      <Text style={[styles.buttonText, on && styles.onPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  step: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  label: { fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 12, backgroundColor: '#fff' },
  note: { opacity: 0.7, fontSize: 13 },
  warn: { color: '#c44', opacity: 1, fontWeight: '600' },
  choice: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#8886' },
  chipOn: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' },
  exam: { gap: 8 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  button: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: '#8886' },
  primary: { flex: 1, alignItems: 'center', backgroundColor: '#2a7', borderColor: '#2a7' },
  disabled: { opacity: 0.45 },
  buttonText: { fontWeight: '700' },
  onPrimary: { color: '#fff' },
  message: { fontWeight: '600' },
});
