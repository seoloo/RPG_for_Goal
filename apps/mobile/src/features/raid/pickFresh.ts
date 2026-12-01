/**
 * Random pick that keeps recently said lines off the table: a little over half
 * of the current pool, so a small pool cannot ping-pong between two lines and a
 * large one still feels random. Lines listed twice keep their double weight.
 */
export function pickFresh(
  lines: readonly string[],
  recent: readonly string[],
  rand: () => number = Math.random,
): string | null {
  const unique = new Set(lines).size;
  if (unique === 0) return null;
  const keepOff = Math.min(recent.length, Math.ceil(unique * 0.6), unique - 1);
  const avoid = new Set(recent.slice(recent.length - keepOff));
  const pool = lines.filter((l) => !avoid.has(l));
  return pool[Math.floor(rand() * pool.length)] ?? pool[0] ?? null;
}
