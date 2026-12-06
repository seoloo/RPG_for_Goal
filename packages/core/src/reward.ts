import { BALANCE as B } from './balance';
import { blocksFor } from './commitment';
import type { DistractionContext, GoalDayInput, GoalDayResult } from './types';

export function streakMultiplier(streak: number): number {
  return 1 + Math.min(streak * B.streakBonusPerDay, B.streakBonusCap);
}

/**
 * XP for hitting the committed target. Every extra 30-minute block in the
 * commitment raises the per-block reward, so bigger promises pay more.
 */
export function commitmentXp(targetMinutes: number, streak: number): number {
  const blocks = blocksFor(targetMinutes);
  const tier = 1 + B.tierBonusPerExtraBlock * (blocks - 1);
  return Math.round(B.baseXpPerBlock * blocks * tier * streakMultiplier(streak));
}

/**
 * Focus combo XP for one day. `sessions` holds, per session, whether each full
 * 30-minute block (from the session start) had no distraction. The k-th clean
 * block in a row pays comboXpPerStep * min(k-1, comboStepCap); a distraction
 * resets the chain, and chains do not carry over between sessions.
 * Mirrors app_private.combo_bonus_xp.
 */
export function comboBonusXp(sessions: readonly (readonly boolean[])[]): number {
  let bonus = 0;
  for (const blocks of sessions) {
    let chain = 0;
    for (const clean of blocks) {
      if (!clean) {
        chain = 0;
        continue;
      }
      chain += 1;
      bonus += B.comboXpPerStep * Math.min(chain - 1, B.comboStepCap);
    }
  }
  return bonus;
}

/** Mirrors app_private.settle_goal_day. There is no partial credit. */
export function settleGoalDay(input: GoalDayInput): GoalDayResult {
  const { targetMinutes, studiedMinutes, streak } = input;
  const success = studiedMinutes >= targetMinutes;

  if (success) {
    const overtimeBlocks = Math.min(blocksFor(studiedMinutes - targetMinutes), B.overtimeBlockCap);
    const comboXp = input.comboXp ?? 0;
    return {
      success,
      xpDelta: commitmentXp(targetMinutes, streak) + overtimeBlocks * B.overtimeXpPerBlock + comboXp,
      hpDelta: B.successHpRegen,
      missedBlocks: 0,
      overtimeBlocks,
      comboXp,
    };
  }

  const missedBlocks = Math.ceil((targetMinutes - studiedMinutes) / B.studyBlockMinutes);
  return {
    success,
    xpDelta: 0,
    hpDelta: -(B.failBaseDamage + B.failDamagePerMissedBlock * missedBlocks),
    missedBlocks,
    overtimeBlocks: 0,
    comboXp: 0,
  };
}

/**
 * Minutes charged for one activity record: rounded, at least one. Rounding up would
 * charge two minutes for the PC's ~61-second segments. Mirrors app_private.charged_minutes.
 */
export function chargedMinutes(minutes: number): number {
  return minutes <= 0 ? 0 : Math.max(1, Math.round(minutes));
}

/** HP lost for `minutes` in a distraction app. Mirrors app_private.record_activity. */
export function distractionDamage(minutes: number, context: DistractionContext): number {
  if (minutes <= 0 || context === 'free') return 0;
  const perMinute =
    context === 'in_session'
      ? B.distractionDamagePerMinuteInSession
      : B.distractionDamagePerMinuteBeforeQuota;
  return Math.min(chargedMinutes(minutes) * perMinute, B.distractionDamageCapPerEvent);
}
