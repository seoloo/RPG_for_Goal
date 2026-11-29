import { BALANCE as B } from './balance';

/** Daily targets are whole 30-minute blocks between the configured min and max. */
export function isValidTargetMinutes(minutes: number): boolean {
  return (
    Number.isInteger(minutes) &&
    minutes >= B.minTargetMinutes &&
    minutes <= B.maxTargetMinutes &&
    minutes % B.studyBlockMinutes === 0
  );
}

export function targetOptions(): number[] {
  const out: number[] = [];
  for (let m = B.minTargetMinutes; m <= B.maxTargetMinutes; m += B.studyBlockMinutes) out.push(m);
  return out;
}

export function blocksFor(minutes: number): number {
  return Math.floor(minutes / B.studyBlockMinutes);
}
