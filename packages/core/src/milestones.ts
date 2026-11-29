import type { CharacterState } from './types';

/** What the character last looked like on this device, to tell what changed since. */
export interface CharacterSnapshot {
  level: number;
  deaths: number;
}

export type Milestone =
  | { kind: 'death'; times: number; level: number }
  | { kind: 'level_up'; from: number; to: number };

export function snapshotOf(c: CharacterState): CharacterSnapshot {
  return { level: c.level, deaths: c.deaths };
}

/**
 * Milestones to celebrate (or mourn) since the last snapshot, most important first.
 * A death outranks a level-up: a death can also drop levels, so after one we
 * only report the death. Nothing is reported on the very first look.
 */
export function milestonesSince(prev: CharacterSnapshot | null, now: CharacterState): Milestone[] {
  if (!prev) return [];
  if (now.deaths > prev.deaths) {
    return [{ kind: 'death', times: now.deaths - prev.deaths, level: now.level }];
  }
  if (now.level > prev.level) {
    return [{ kind: 'level_up', from: prev.level, to: now.level }];
  }
  return [];
}
