import type { Goal, GoalProgress } from '@rpg/api';

/**
 * The goal to fight: the player's pick while it is still open, else the first
 * goal still short of today's quota, else the first goal.
 */
export function pickGoal(
  goals: Goal[],
  progress: GoalProgress[] | undefined,
  picked: string | null,
): string | null {
  if (picked && goals.some((g) => g.id === picked)) return picked;
  const behind = goals.find((g) => (progress?.find((p) => p.goalId === g.id)?.remainingMinutes ?? 1) > 0);
  return (behind ?? goals[0])?.id ?? null;
}
