import { useEffect, useRef, useState } from 'react';
import type { BossStatus, ReadingStatus, TodayStatus } from '@rpg/api';
import { raidView, type RaidView } from './raidModel';
import { readingView } from './readingFoe';

/** Never predict further than this past the last server value. */
const MAX_PREDICT_S = 90;
const TICK_MS = 1000;

/** Seconds to predict: from the later of the last refresh and the start of this fight. */
function since(fetchedAt: number, fightStart: number, now: number): number {
  if (fetchedAt <= 0) return 0;
  const from = Math.max(fetchedAt, fightStart);
  return Math.max(0, Math.min(MAX_PREDICT_S, (now - from) / 1000));
}

/**
 * The raid as it should look right now. The server credits study time once a
 * minute; in between, the boss HP keeps draining at one study second per
 * second (capped, see MAX_PREDICT_S) and snaps back to the server on the next
 * refresh. A foe's HP is only ever shown going down, so a refresh that lands
 * a little behind the prediction does not make the boss heal on screen.
 */
export function useRaidClock({
  today,
  todayFetchedAt,
  bosses,
  bossesFetchedAt,
  activeGoalId,
  focusGoalId,
  level,
  reading = null,
}: {
  today: TodayStatus | null;
  todayFetchedAt: number;
  bosses: BossStatus[] | null;
  bossesFetchedAt: number;
  activeGoalId: string | null;
  /** goal whose bosses are shown (the session's while fighting) */
  focusGoalId: string | null;
  level: number;
  /** a running reading (reading mode), with when it was last fetched */
  reading?: { status: ReadingStatus; fetchedAt: number } | null;
}): RaidView {
  const [now, setNow] = useState(() => Date.now());
  const readingId = reading?.status.session?.id ?? null;
  const fighting = activeGoalId !== null || readingId !== null;

  // When the current fight began on this device: time before it was not study (or reading) time.
  const fightId = readingId !== null ? `reading:${readingId}` : activeGoalId;
  const fight = useRef<{ id: string | null; at: number }>({ id: null, at: 0 });
  if (fight.current.id !== fightId) fight.current = { id: fightId, at: Date.now() };
  const fightStart = fight.current.at;

  useEffect(() => {
    if (!fighting) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [fighting]);

  const raid = raidView(
    today,
    bosses,
    {
      goalId: activeGoalId,
      focusGoalId: activeGoalId ?? focusGoalId,
      todayExtra: fighting ? since(todayFetchedAt, fightStart, now) : 0,
      bossExtra: fighting ? since(bossesFetchedAt, fightStart, now) : 0,
    },
    level,
  );
  const view =
    reading && readingId !== null
      ? readingView(raid, reading.status, since(reading.fetchedAt, fightStart, now))
      : raid;

  // Lowest HP shown so far per foe, for the foe's current max HP. A new max (a
  // bigger exam plan, a goal added for today, a level-up's power) starts over:
  // the foe really got more HP, so it may come back up, even from 0.
  const lowest = useRef(new Map<string, { hpMax: number; hp: number }>());
  const clamp = <T extends { key: string; hp: number; hpMax: number }>(foe: T | null): T | null => {
    if (!foe) return null;
    const prev = lowest.current.get(foe.key);
    const hp = prev === undefined || prev.hpMax !== foe.hpMax ? foe.hp : Math.min(prev.hp, foe.hp);
    lowest.current.set(foe.key, { hpMax: foe.hpMax, hp });
    return hp === foe.hp ? foe : { ...foe, hp };
  };
  return { ...view, front: clamp(view.front), backdrop: clamp(view.backdrop) };
}
