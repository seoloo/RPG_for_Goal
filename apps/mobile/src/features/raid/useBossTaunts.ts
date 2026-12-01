import { useEffect, useRef, useState } from 'react';
import { hurtLines, idleTaunts, pickLine, type TauntContext } from './taunts';

const IDLE_EVERY_MS = 6000;
const FIGHT_EVERY_MS = 11000;
const SHOWN_MS = 3200;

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

  useEffect(() => {
    // A new situation (fight started or ended) clears whatever was being said.
    setLine(null);
    if (!running || !alive) return;
    let last: string | null = null;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const say = () => {
      const now = latest.current;
      last = pickLine(now.fighting ? hurtLines(now.hpRatio) : idleTaunts(now.context), last);
      setLine(last);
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
