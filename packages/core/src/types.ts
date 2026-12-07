export type DevicePlatform = 'ios' | 'android' | 'windows' | 'macos' | 'web';

/** Server-side classification of an app. Clients never decide this. */
export type ActivityCategory = 'distraction' | 'study' | 'neutral';

export interface CharacterState {
  level: number;
  xpTotal: number;
  hp: number;
  maxHp: number;
  streak: number;
  deaths: number;
  /** hero playing now (see heroes.ts); null until the first pick */
  heroId: string | null;
}

export interface GoalDayInput {
  targetMinutes: number;
  studiedMinutes: number;
  /** streak BEFORE this day is settled */
  streak: number;
  /** focus combo XP earned that day (see comboBonusXp); paid only on success */
  comboXp?: number;
  /** max HP of the hero in play (success heals a share of it) */
  maxHp: number;
}

/** One game day of all goals with a commitment, settled once. Mirrors app_private.settle_user_day. */
export interface DayInput {
  goals: readonly { targetMinutes: number; studiedMinutes: number }[];
  /** streak BEFORE this day is settled */
  streak: number;
  /** focus combo XP earned that day over all goals; paid only on success */
  comboXp?: number;
  /** max HP of the hero in play (success heals a share of it) */
  maxHp: number;
}

export interface GoalDayResult {
  success: boolean;
  xpDelta: number;
  hpDelta: number;
  missedBlocks: number;
  overtimeBlocks: number;
  comboXp: number;
}

/** Where a distraction happened, which decides how hard it hits. */
export type DistractionContext = 'in_session' | 'before_quota' | 'free';

/** ISO-8601 date of the user's game day, e.g. "2026-11-29". */
export type LocalDay = string;

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
