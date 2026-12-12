import type { SupabaseClient } from '@supabase/supabase-js';
import type { Rarity } from '@rpg/core';
import { unwrap } from '../errors';
import type { BossStatusKind } from './bosses';

/** A finished goal and what it took. Built by the server from its own records. */
export interface Conquest {
  goalId: string;
  title: string;
  status: 'achieved' | 'archived';
  firstDay: string;
  /** last settled day, or the exam day the goal was finished on */
  lastDay: string;
  /** closed, but still counted today (leaves from tomorrow) */
  finishing: boolean;
  studiedMinutes: number;
  settledDays: number;
  /** settled days on which the goal's promise was kept */
  keptDays: number;
  /** longest run of kept days in a row */
  bestRun: number;
  boss: {
    status: BossStatusKind;
    totalMinutes: number | null;
    deadline: string | null;
    rewardXp: number;
    rewardName: string | null;
    rewardRarity: Rarity | null;
  } | null;
}

interface ConquestRow {
  goal_id: string;
  title: string;
  status: 'achieved' | 'archived';
  first_day: string;
  last_day: string;
  finishing: boolean;
  studied_minutes: number;
  settled_days: number;
  kept_days: number;
  best_run: number;
  boss: {
    status: BossStatusKind;
    total_minutes: number | null;
    deadline: string | null;
    reward_xp: number;
    reward_name: string | null;
    reward_rarity: Rarity | null;
  } | null;
}

export type AchievementMetric =
  | 'study_minutes'
  | 'kept_days'
  | 'best_streak'
  | 'best_day_minutes'
  | 'best_day_percent'
  | 'bosses_defeated'
  | 'goals_achieved'
  | 'level';

/** One badge on the board, earned or not. */
export interface Achievement {
  id: string;
  name: string;
  description: string;
  metric: AchievementMetric;
  threshold: number;
  /** the metric now (progress toward an unearned badge) */
  value: number;
  /** game day it was earned; null while not earned */
  earnedOn: string | null;
  /** earned by this very check */
  isNew: boolean;
}

interface AchievementRow {
  id: string;
  name: string;
  description: string;
  metric: AchievementMetric;
  threshold: number;
  value: number;
  earned_on: string | null;
  new: boolean;
}

/** Read-only: records come from what the server already settled. */
export function createRecordRepository(sb: SupabaseClient) {
  return {
    /**
     * The whole badge board. The server awards every badge its records already
     * justify during this call; those come back with `isNew`.
     */
    async achievements(): Promise<Achievement[]> {
      const rows = unwrap<AchievementRow[]>(await sb.rpc('check_achievements'));
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        metric: r.metric,
        threshold: r.threshold,
        value: r.value,
        earnedOn: r.earned_on,
        isNew: r.new,
      }));
    },

    async conquests(): Promise<Conquest[]> {
      const rows = unwrap<ConquestRow[]>(await sb.rpc('get_conquests'));
      return rows.map((r) => ({
        goalId: r.goal_id,
        title: r.title,
        status: r.status,
        firstDay: r.first_day,
        lastDay: r.last_day,
        finishing: r.finishing,
        studiedMinutes: r.studied_minutes,
        settledDays: r.settled_days,
        keptDays: r.kept_days,
        bestRun: r.best_run,
        boss: r.boss
          ? {
              status: r.boss.status,
              totalMinutes: r.boss.total_minutes,
              deadline: r.boss.deadline,
              rewardXp: r.boss.reward_xp,
              rewardName: r.boss.reward_name,
              rewardRarity: r.boss.reward_rarity,
            }
          : null,
      }));
    },
  };
}
