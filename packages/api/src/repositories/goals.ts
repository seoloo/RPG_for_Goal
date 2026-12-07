import type { SupabaseClient } from '@supabase/supabase-js';
import { isValidTargetMinutes } from '@rpg/core';
import { unwrap } from '../errors';

export type GoalKind = 'certification' | 'skill' | 'custom';

export interface Goal {
  id: string;
  title: string;
  kind: GoalKind;
  targetDate: string | null;
  status: 'active' | 'achieved' | 'archived';
  /** Game day from which a closed goal no longer counts; null while open. */
  closedFrom: string | null;
}

/** One daily-time promise; the latest one with effectiveFrom <= day applies that day. */
export interface Commitment {
  goalId: string;
  effectiveFrom: string;
  targetMinutes: number;
}

/**
 * Whether the goal still counts on that game day (ISO date). A goal closed today
 * is still owed and can still be studied until the day ends.
 */
export function goalOpenOn(goal: Goal, day: string): boolean {
  return goal.closedFrom === null || day < goal.closedFrom;
}

interface GoalRow {
  id: string;
  title: string;
  kind: GoalKind;
  target_date: string | null;
  status: Goal['status'];
  closed_from: string | null;
}

interface CommitmentRow {
  goal_id: string;
  effective_from: string;
  target_minutes: number;
}

const GOAL_COLUMNS = 'id, title, kind, target_date, status, closed_from';
/** Same bounds as the goals.title check constraint. */
const GOAL_TITLE_MIN = 1;
const GOAL_TITLE_MAX = 80;

const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  targetDate: r.target_date,
  status: r.status,
  closedFrom: r.closed_from,
});

export function createGoalRepository(sb: SupabaseClient) {
  return {
    async list(): Promise<Goal[]> {
      const rows = unwrap<GoalRow[]>(
        await sb.from('goals').select(GOAL_COLUMNS).order('created_at'),
      );
      return rows.map(toGoal);
    },

    /** user_id is filled in by the database from the JWT. */
    async create(input: { title: string; kind: GoalKind; targetDate?: string }): Promise<Goal> {
      const row = unwrap<GoalRow>(
        await sb
          .from('goals')
          .insert({ title: input.title, kind: input.kind, target_date: input.targetDate ?? null })
          .select(GOAL_COLUMNS)
          .single(),
      );
      return toGoal(row);
    },

    /** Returns the game day from which the new target applies (never today, except the first time). */
    async setDailyTarget(goalId: string, targetMinutes: number): Promise<string> {
      if (!isValidTargetMinutes(targetMinutes)) {
        throw new RangeError('target must be 30-minute blocks between 30 and 720');
      }
      return unwrap<string>(
        await sb.rpc('set_daily_commitment', { p_goal: goalId, p_target_minutes: targetMinutes }),
      );
    },

    /** Every daily-time promise of the user's goals, oldest first. */
    async commitments(): Promise<Commitment[]> {
      const rows = unwrap<CommitmentRow[]>(
        await sb
          .from('daily_commitments')
          .select('goal_id, effective_from, target_minutes')
          .order('effective_from'),
      );
      return rows.map((r) => ({ goalId: r.goal_id, effectiveFrom: r.effective_from, targetMinutes: r.target_minutes }));
    },

    /**
     * Renames a goal. Only the name changes: commitments, sessions and the boss
     * stay as they are. RLS limits it to the user's own goals.
     */
    async rename(goalId: string, title: string): Promise<Goal> {
      const name = title.trim();
      if (name.length < GOAL_TITLE_MIN || name.length > GOAL_TITLE_MAX) {
        throw new RangeError(`title must be ${GOAL_TITLE_MIN}-${GOAL_TITLE_MAX} characters`);
      }
      const row = unwrap<GoalRow>(
        await sb.from('goals').update({ title: name }).eq('id', goalId).select(GOAL_COLUMNS).single(),
      );
      return toGoal(row);
    },

    /** Passed or given up: still settled today, gone from tomorrow. Returns that day. */
    async close(goalId: string, status: 'achieved' | 'archived'): Promise<string> {
      return unwrap<string>(await sb.rpc('close_goal', { p_goal: goalId, p_status: status }));
    },
  };
}
