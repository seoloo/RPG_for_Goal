import { useCallback, useEffect, useState } from 'react';
import { milestonesSince, snapshotOf, type CharacterSnapshot, type CharacterState, type Milestone } from '@rpg/core';
import { api } from '@/lib/api';
import { readKey, writeKey } from '@/platform/kv';

const SNAPSHOT_KEY = 'rpg.character-snapshot';

function parseSnapshot(raw: string | null): CharacterSnapshot | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v === 'object' && v !== null && 'level' in v && 'deaths' in v) {
      const { level, deaths } = v;
      const heroId = 'heroId' in v ? v.heroId : undefined;
      if (typeof level === 'number' && typeof deaths === 'number') {
        return typeof heroId === 'string' || heroId === null ? { level, deaths, heroId } : { level, deaths };
      }
    }
  } catch {
    // corrupted value: treat as a first look
  }
  return null;
}

export interface ShownMilestone {
  milestone: Milestone;
  /** XP lost by the latest death (death milestones only). */
  xpLost: number | null;
  /** The fall was a reset (back to level 1), not an ordinary death. */
  reset: boolean;
  /** hero it happened to (whose looks to show) */
  heroId: string | null;
}

/**
 * Compares the character with what this device showed last time and queues
 * level-up / death scenes. Display only: the server already applied everything.
 */
export function useMilestones(character: CharacterState | null) {
  const [queue, setQueue] = useState<ShownMilestone[]>([]);

  useEffect(() => {
    if (!character) return;
    let cancelled = false;
    void (async () => {
      const found = milestonesSince(parseSnapshot(await readKey(SNAPSHOT_KEY)), character);
      await writeKey(SNAPSHOT_KEY, JSON.stringify(snapshotOf(character)));
      if (found.length === 0) return;

      const shown: ShownMilestone[] = [];
      for (const m of found) {
        let xpLost: number | null = null;
        let reset = false;
        if (m.kind === 'death') {
          const events = await api.character.recentEvents(30).catch(() => []);
          const fall = events.find((e) => e.reason === 'death' || e.reason === 'reset');
          xpLost = fall ? -fall.xpDelta : null;
          reset = fall?.reason === 'reset';
        }
        shown.push({ milestone: m, xpLost, reset, heroId: character.heroId });
      }
      if (!cancelled) setQueue((q) => [...q, ...shown]);
    })();
    return () => {
      cancelled = true;
    };
  }, [character]);

  const dismiss = useCallback(() => setQueue((q) => q.slice(1)), []);
  return { current: queue[0] ?? null, dismiss };
}
