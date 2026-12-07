import { useEffect, useRef, useState } from 'react';
import { pickFresh } from './pickFresh';
import { hurtLines, idleTaunts, type TauntContext } from './taunts';

const IDLE_EVERY_MS = 6000;
const FIGHT_EVERY_MS = 11000;
/** Lines said lately, across fights and rests, so a new fight does not reopen with the same line. */
const RECENT_MAX = 40;

/** Lines kept in the boss's chat box: the one before (faded) and the latest. */
const LOG_LINES = 2;

/**
 * What the boss says, as a short chat log (oldest first): needling lines built
 * from today's numbers while you rest, and groans that get more desperate as
 * its HP drops while you study.
 */
export function useBossTaunts({
  running,
  fighting,
  alive,
  hpRatio,
  context,
}: {
  running: boolean;
  fighting: boolean;
  /** a foe is standing (not beaten) */
  alive: boolean;
  hpRatio: number;
  context: TauntContext;
}): readonly string[] {
  const [log, setLog] = useState<readonly string[]>([]);
  // Latest inputs without restarting the timer every clock tick.
  const latest = useRef({ context, hpRatio, fighting });
  latest.current = { context, hpRatio, fighting };
  const recent = useRef<string[]>([]);

  useEffect(() => {
    // Nobody standing: nobody talking. Otherwise the log carries over into the next situation.
    if (!alive) setLog([]);
    if (!running || !alive) return;
    const say = () => {
      const now = latest.current;
      const next = pickFresh(now.fighting ? hurtLines(now.hpRatio) : idleTaunts(now.context), recent.current);
      if (!next) return;
      recent.current = [...recent.current, next].slice(-RECENT_MAX);
      setLog((l) => [...l, next].slice(-LOG_LINES));
    };
    const first = setTimeout(say, fighting ? 4000 : 1200);
    const loop = setInterval(say, fighting ? FIGHT_EVERY_MS : IDLE_EVERY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
    };
  }, [running, fighting, alive]);

  return log;
}
