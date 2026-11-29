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

/** Mirrors app_private.settle_goal_day. There is no partial credit. */
export function settleGoalDay(input: GoalDayInput): GoalDayResult {
  const { targetMinutes, studiedMinutes, streak } = input;
  const success = studiedMinutes >= targetMinutes;

  if (success) {
    const overtimeBlocks = Math.min(blocksFor(studiedMinutes - targetMinutes), B.overtimeBlockCap);
    return {
      success,
      xpDelta: commitmentXp(targetMinutes, streak) + overtimeBlocks * B.overtimeXpPerBlock,
      hpDelta: B.successHpRegen,
      missedBlocks: 0,
      overtimeBlocks,
    };
  }

  const missedBlocks = Math.ceil((targetMinutes - studiedMinutes) / B.studyBlockMinutes);
  return {
    success,
    xpDelta: 0,
    hpDelta: -(B.failBaseDamage + B.failDamagePerMissedBlock * missedBlocks),
    missedBlocks,
    overtimeBlocks: 0,
  };
}

/** HP lost for `minutes` in a distraction app. Mirrors app_private.record_activity. */
export function distractionDamage(minutes: number, context: DistractionContext): number {
  if (minutes <= 0 || context === 'free') return 0;
  const perMinute =
    context === 'in_session'
      ? B.distractionDamagePerMinuteInSession
      : B.distractionDamagePerMinuteBeforeQuota;
  return Math.min(Math.ceil(minutes) * perMinute, B.distractionDamageCapPerEvent);
}
