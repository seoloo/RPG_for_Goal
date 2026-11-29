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
}

interface GoalRow {
  id: string;
  title: string;
  kind: GoalKind;
  target_date: string | null;
  status: Goal['status'];
}

const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  targetDate: r.target_date,
  status: r.status,
});

export function createGoalRepository(sb: SupabaseClient) {
  return {
    async list(): Promise<Goal[]> {
      const rows = unwrap<GoalRow[]>(
        await sb.from('goals').select('id, title, kind, target_date, status').order('created_at'),
      );
      return rows.map(toGoal);
    },

    /** user_id is filled in by the database from the JWT. */
    async create(input: { title: string; kind: GoalKind; targetDate?: string }): Promise<Goal> {
      const row = unwrap<GoalRow>(
        await sb
          .from('goals')
          .insert({ title: input.title, kind: input.kind, target_date: input.targetDate ?? null })
          .select('id, title, kind, target_date, status')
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

    async close(goalId: string, status: 'achieved' | 'archived'): Promise<string> {
      return unwrap<string>(await sb.rpc('close_goal', { p_goal: goalId, p_status: status }));
    },
  };
}
