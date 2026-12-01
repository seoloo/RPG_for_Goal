import { useEffect, useRef, useState } from 'react';
import { pickFresh } from './pickFresh';
import { hurtLines, idleTaunts, type TauntContext } from './taunts';

const IDLE_EVERY_MS = 6000;
const FIGHT_EVERY_MS = 11000;
const SHOWN_MS = 3200;
/** Lines said lately, across fights and rests, so a new fight does not reopen with the same line. */
const RECENT_MAX = 40;

/**
 * The boss's speech bubble: needling lines built from today's numbers while
 * you rest, and groans that get more desperate as its HP drops while you study.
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
}): string | null {
  const [line, setLine] = useState<string | null>(null);
  // Latest inputs without restarting the timer every clock tick.
  const latest = useRef({ context, hpRatio, fighting });
  latest.current = { context, hpRatio, fighting };
  const recent = useRef<string[]>([]);

  useEffect(() => {
    // A new situation (fight started or ended) clears whatever was being said.
    setLine(null);
    if (!running || !alive) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const say = () => {
      const now = latest.current;
      const next = pickFresh(now.fighting ? hurtLines(now.hpRatio) : idleTaunts(now.context), recent.current);
      if (next) recent.current = [...recent.current, next].slice(-RECENT_MAX);
      setLine(next);
      clearTimeout(hide);
      hide = setTimeout(() => setLine(null), SHOWN_MS);
    };
    const first = setTimeout(say, fighting ? 4000 : 1200);
    const loop = setInterval(say, fighting ? FIGHT_EVERY_MS : IDLE_EVERY_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(hide);
      clearInterval(loop);
    };
  }, [running, fighting, alive]);

  return line;
}
