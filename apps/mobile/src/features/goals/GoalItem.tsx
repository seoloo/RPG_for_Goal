import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BALANCE, commitmentXp, settleGoalDay } from '@rpg/core';
import { errorText, goalPauseOpen, goalPausedOn, type Goal } from '@rpg/api';
import { api } from '@/lib/api';
import { formatDay, formatMinutes } from '@/lib/format';
import type { GoalPlan } from './plan';
import { TargetPicker } from './TargetPicker';

type Panel = 'none' | 'time' | 'close' | 'pause';

const CLOSED_LABEL: Readonly<Record<Goal['status'], string>> = {
  active: '',
  achieved: '합격·달성',
  archived: '그만둠',
};

/**
 * One goal: its promise for today and what is scheduled, its exam boss (the
 * `boss` slot), plus the changes a player may make (daily time, pause, close).
 * All take effect from tomorrow; today stays as promised.
 */
export function GoalItem({
  goal,
  plan,
  localDay,
  boss,
  onChanged,
}: {
  goal: Goal;
  plan: GoalPlan;
  localDay: string;
  /** the goal's exam boss: its card and plan editor, or the summon form */
  boss?: ReactNode;
  onChanged: () => void;
}) {
  const [panel, setPanel] = useState<Panel>('none');
  const [target, setTarget] = useState(plan.next?.minutes ?? plan.todayMinutes ?? 60);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const closing = goal.closedFrom !== null;
  const restingToday = goalPausedOn(goal, localDay);
  const pauseOpen = goalPauseOpen(goal);
  const fromLabel = (day: string) => (day === localDay ? '오늘' : formatDay(day));

  const run = async (work: () => Promise<string>, done: (from: string) => string, failText: string) => {
    setBusy(true);
    try {
      const from = await work();
      setMessage(done(from));
      setPanel('none');
      onChanged();
    } catch (e) {
      setMessage(errorText(failText, e));
    } finally {
      setBusy(false);
    }
  };

  const saveTime = () =>
    run(
      () => api.goals.setDailyTarget(goal.id, target),
      (from) => `${fromLabel(from)}부터 하루 ${formatMinutes(target)}입니다.`,
      '하루 시간을 바꾸지 못했습니다.',
    );
  const close = (status: 'achieved' | 'archived') =>
    run(
      () => api.goals.close(goal.id, status),
      (from) => `${formatDay(from)}부터 정산에서 빠집니다. 오늘 약속은 그대로예요.`,
      '목표를 끝내지 못했습니다.',
    );

  const pause = () =>
    run(
      () => api.goals.pause(goal.id),
      (from) => `${formatDay(from)}부터 쉬어요. 오늘 할 일과 정산에서 빠집니다. 오늘 약속은 그대로예요.`,
      '일시 중단하지 못했습니다.',
    );
  const resume = () =>
    run(
      () => api.goals.resume(goal.id),
      (from) =>
        from === localDay
          ? '일시 중단을 취소했어요. 그대로 계속합니다.'
          : `${formatDay(from)}부터 다시 오늘 할 일과 정산에 들어갑니다.`,
      '다시 시작하지 못했습니다.',
    );

  const failHp = settleGoalDay({ targetMinutes: target, studiedMinutes: 0, streak: 0, maxHp: BALANCE.baseMaxHp }).hpDelta;

  return (
    <View style={[styles.card, closing && styles.cardClosing]}>
      <Text style={styles.title}>{goal.title}</Text>
      <Text>
        오늘 {restingToday ? '쉬는 중' : plan.todayMinutes !== null ? formatMinutes(plan.todayMinutes) : '약속 없음'}
        {plan.next && !closing ? ` · ${formatDay(plan.next.from)}부터 ${formatMinutes(plan.next.minutes)}` : ''}
      </Text>
      {!closing && goal.pause ? <PauseLine pause={goal.pause} localDay={localDay} /> : null}
      {closing ? (
        <Text style={styles.muted}>
          {CLOSED_LABEL[goal.status]} · 오늘까지 정산하고 {formatDay(goal.closedFrom ?? localDay)}부터 빠집니다
        </Text>
      ) : null}

      {boss}

      {!closing && panel === 'none' ? (
        <View style={styles.actions}>
          <SmallButton label="하루 시간 바꾸기" onPress={() => setPanel('time')} />
          {pauseOpen ? (
            <SmallButton
              label={restingToday ? '다시 시작' : '일시 중단 취소'}
              primary
              disabled={busy}
              onPress={() => void resume()}
            />
          ) : (
            <SmallButton label="일시 중단" onPress={() => setPanel('pause')} />
          )}
          <SmallButton label="목표 끝내기" onPress={() => setPanel('close')} />
        </View>
      ) : null}

      {panel === 'time' ? (
        <View style={styles.panel}>
          <TargetPicker value={target} onChange={setTarget} />
          <Text>
            이 목표만 있을 때 성공 +{commitmentXp(target, 0)} XP · 실패 {failHp} HP
          </Text>
          <Text style={styles.muted}>바꾼 시간은 내일부터 적용됩니다. 오늘 약속은 그대로예요.</Text>
          <View style={styles.actions}>
            <SmallButton label="저장" primary disabled={busy} onPress={() => void saveTime()} />
            <SmallButton label="취소" onPress={() => setPanel('none')} />
          </View>
        </View>
      ) : null}

      {panel === 'pause' ? (
        <View style={styles.panel}>
          <Text>
            내일부터 이 목표를 쉬게 합니다. 쉬는 동안 오늘 할 일과 정산에서 빠져 실패 벌칙도 없어요. 오늘 약속은
            그대로 정산됩니다. 언제든 다시 시작할 수 있고, 다시 시작도 다음 날부터예요. 시험일은 그대로라 시험의
            군주는 멈추지 않아요.
          </Text>
          <View style={styles.actions}>
            <SmallButton label="내일부터 쉬기" primary disabled={busy} onPress={() => void pause()} />
            <SmallButton label="취소" onPress={() => setPanel('none')} />
          </View>
        </View>
      ) : null}

      {panel === 'close' ? (
        <View style={styles.panel}>
          <Text>
            오늘 약속은 그대로 정산되고, 내일부터 이 목표는 정산·공부 목록·보스전에서 빠집니다. 되돌릴 수 없어요.
          </Text>
          <View style={styles.actions}>
            <SmallButton label="합격·달성했어요" primary disabled={busy} onPress={() => void close('achieved')} />
            <SmallButton label="그만둘게요" danger disabled={busy} onPress={() => void close('archived')} />
            <SmallButton label="취소" onPress={() => setPanel('none')} />
          </View>
        </View>
      ) : null}

      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

/** "12월 8일부터 쉬어요" / "쉬는 중" / "쉬는 중 · 12월 9일부터 다시"; nothing for a pause that is over. */
function PauseLine({ pause, localDay }: { pause: NonNullable<Goal['pause']>; localDay: string }) {
  const { from, until } = pause;
  if (until !== null && until <= localDay) return null; // an old pause, over
  const text =
    from > localDay
      ? `${formatDay(from)}부터 쉬어요`
      : until === null
        ? '쉬는 중'
        : `쉬는 중 · ${formatDay(until)}부터 다시`;
  return <Text style={styles.paused}>⏸ {text}</Text>;
}

function SmallButton({
  label,
  onPress,
  primary,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.button, primary && styles.buttonPrimary, danger && styles.buttonDanger, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, (primary || danger) && styles.buttonTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#8884', backgroundColor: '#fff' },
  cardClosing: { opacity: 0.75 },
  title: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.65, fontSize: 13 },
  panel: { gap: 8, paddingTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: '#8886' },
  buttonPrimary: { backgroundColor: '#2a7', borderColor: '#2a7' },
  buttonDanger: { backgroundColor: '#c44', borderColor: '#c44' },
  buttonText: { fontWeight: '600' },
  buttonTextOn: { color: '#fff' },
  disabled: { opacity: 0.5 },
  message: { fontWeight: '600' },
  paused: { fontWeight: '600', color: '#8a6420' },
});
